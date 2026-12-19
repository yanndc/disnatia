import assert from "node:assert/strict";
import { describe, test } from "node:test";
import {
  assertPublicHttpUrl,
  hasValidBearerToken,
  isPublicHttpUrl,
  rateLimit,
  safeEqual,
} from "./security";

describe("safeEqual", () => {
  test("accepte l'égalité stricte et refuse toute différence", () => {
    assert.equal(safeEqual("secret", "secret"), true);
    assert.equal(safeEqual("secret", "secreT"), false);
    assert.equal(safeEqual("secret", "secrets"), false);
    assert.equal(safeEqual("", ""), true);
  });
});

describe("hasValidBearerToken", () => {
  const req = (auth?: string) =>
    new Request("http://localhost/api", auth ? { headers: { authorization: auth } } : undefined);

  test("accepte le bon jeton (schéma Bearer insensible à la casse)", () => {
    assert.equal(hasValidBearerToken(req("Bearer abc123"), "abc123"), true);
    assert.equal(hasValidBearerToken(req("bearer abc123"), "abc123"), true);
  });

  test("refuse jeton absent, faux ou secret non configuré", () => {
    assert.equal(hasValidBearerToken(req(), "abc123"), false);
    assert.equal(hasValidBearerToken(req("Bearer autre"), "abc123"), false);
    assert.equal(hasValidBearerToken(req("Bearer abc123"), ""), false);
    assert.equal(hasValidBearerToken(req("Bearer abc123"), undefined), false);
  });
});

describe("rateLimit", () => {
  test("bloque au-delà de la limite puis réinitialise après la fenêtre", () => {
    const key = `test-${Math.random()}`;
    const t0 = 1_000_000;
    assert.equal(rateLimit(key, 2, 1000, t0).ok, true);
    assert.equal(rateLimit(key, 2, 1000, t0 + 1).ok, true);
    const blocked = rateLimit(key, 2, 1000, t0 + 2);
    assert.equal(blocked.ok, false);
    assert.ok(blocked.retryAfterSeconds >= 1);
    assert.equal(rateLimit(key, 2, 1000, t0 + 1001).ok, true);
  });
});

describe("assertPublicHttpUrl", () => {
  test("accepte un flux public", () => {
    assert.equal(
      assertPublicHttpUrl("https://www.lapresse.ca/affaires/rss").hostname,
      "www.lapresse.ca",
    );
    assert.equal(isPublicHttpUrl("http://example.com/feed.xml"), true);
  });

  test("refuse hôtes internes, IPv6 littéraux, identifiants et schémas non http(s)", () => {
    for (const bad of [
      "http://localhost:3000/api",
      "http://127.0.0.1/",
      "http://169.254.169.254/latest/meta-data/",
      "http://10.0.0.5/feed",
      "http://192.168.1.2/feed",
      "http://172.16.0.1/feed",
      "http://100.64.0.1/feed",
      "http://[::1]/",
      "http://foo.local/feed",
      "http://user:pass@example.com/feed",
      "file:///etc/passwd",
      "javascript:alert(1)",
    ]) {
      assert.equal(isPublicHttpUrl(bad), false, bad);
    }
  });
});
