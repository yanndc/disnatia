import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { POST } from "./route";

const MAX_FILE_BYTES = 15 * 1024 * 1024;

function uploadRequest(file: File | null, extra: Record<string, string> = {}): Request {
  const form = new FormData();
  if (file) form.append("file", file);
  for (const [key, value] of Object.entries(extra)) form.append(key, value);
  return new Request("http://localhost/api/imports", { method: "POST", body: form });
}

describe("POST /api/imports — gardes d'entrée", () => {
  test("sans fichier → 400", async () => {
    const res = await POST(uploadRequest(null));
    assert.equal(res.status, 400);
    const json = (await res.json()) as { error: string };
    assert.match(json.error, /Aucun fichier/);
  });

  test("fichier au-delà de 15 Mo → 413", async () => {
    const bigFile = new File([new Uint8Array(MAX_FILE_BYTES + 1)], "enorme.csv", { type: "text/csv" });
    const res = await POST(uploadRequest(bigFile));
    assert.equal(res.status, 413);
    const json = (await res.json()) as { error: string };
    assert.match(json.error, /trop volumineux/i);
  });

  test("fichier qui n'est pas un export Disnat → 422", async () => {
    const csv = new File(["bonjour;monde\n1;2\n"], "inconnu.csv", { type: "text/csv" });
    const res = await POST(uploadRequest(csv));
    assert.equal(res.status, 422);
    const json = (await res.json()) as { error: string };
    assert.ok(json.error.length > 0);
  });
});