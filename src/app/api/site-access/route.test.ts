import assert from "node:assert/strict";
import { before, describe, test } from "node:test";

process.env.SITE_ACCESS_PASSWORD = "mot-de-passe-test";

import { GET, POST } from "./route";

let counter = 0;
/** IP distincte par requête : le limiteur de débit est partagé par le module. */
function nextIp(): string {
  counter += 1;
  return `10.0.9.${counter}`;
}

function postRequest(body: unknown, ip = nextIp()): Request {
  return new Request("http://localhost/api/site-access", {
    method: "POST",
    headers: { "content-type": "application/json", "x-forwarded-for": ip },
    body: JSON.stringify(body),
  });
}

describe("GET /api/site-access", () => {
  test("verrou actif quand le mot de passe est configuré", async () => {
    const res = await GET();
    assert.equal(res.status, 200);
    assert.deepEqual(await res.json(), { lockEnabled: true });
  });
});

describe("POST /api/site-access", () => {
  test("bon mot de passe → cookie httpOnly + redirection interne", async () => {
    const res = await POST(postRequest({ password: "mot-de-passe-test", redirect: "/comptes" }));
    assert.equal(res.status, 200);
    const json = (await res.json()) as { ok: boolean; redirect: string };
    assert.equal(json.ok, true);
    assert.equal(json.redirect, "/comptes");
    const cookie = res.headers.get("set-cookie") ?? "";
    assert.match(cookie, /disnatia_site_access=[0-9a-f]{64}/);
    assert.match(cookie, /httponly/i);
    assert.match(cookie, /samesite=lax/i);
  });

  test("redirection externe neutralisée", async () => {
    const res = await POST(postRequest({ password: "mot-de-passe-test", redirect: "//evil.example" }));
    assert.equal(res.status, 200);
    const json = (await res.json()) as { redirect: string };
    assert.equal(json.redirect, "/overview");
  });

  test("mot de passe faux → 401", async () => {
    const res = await POST(postRequest({ password: "mauvais" }));
    assert.equal(res.status, 401);
  });

  test("corps JSON invalide → 400", async () => {
    const res = await POST(
      new Request("http://localhost/api/site-access", {
        method: "POST",
        headers: { "content-type": "application/json", "x-forwarded-for": nextIp() },
        body: "{pas du json",
      }),
    );
    assert.equal(res.status, 400);
  });

  test("au-delà de 10 essais sur la même IP, même le bon mot de passe est bloqué (429)", async () => {
    const ip = nextIp();
    for (let i = 0; i < 10; i += 1) {
      const attempt = await POST(postRequest({ password: "faux" }, ip));
      assert.equal(attempt.status, 401, `essai ${i + 1}`);
    }
    const blocked = await POST(postRequest({ password: "mot-de-passe-test" }, ip));
    assert.equal(blocked.status, 429);
    assert.ok(Number(blocked.headers.get("retry-after")) >= 1);
  });
});

describe("POST /api/site-access sans mot de passe configuré", () => {
  before(() => {
    delete process.env.SITE_ACCESS_PASSWORD;
  });

  test("renvoie 503 (verrou non configuré)", async () => {
    const res = await POST(
      new Request("http://localhost/api/site-access", {
        method: "POST",
        headers: { "content-type": "application/json", "x-forwarded-for": nextIp() },
        body: JSON.stringify({ password: "peu importe" }),
      }),
    );
    assert.equal(res.status, 503);
  });
});