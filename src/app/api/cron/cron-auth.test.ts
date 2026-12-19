import assert from "node:assert/strict";
import { describe, test } from "node:test";
import type { NextRequest } from "next/server";
import { POST as backfillPost } from "./backfill-market-history/route";
import { POST as eodPost } from "./eod-report/route";
import { POST as newsPost } from "./refresh-news/route";

const SECRET = "secret-cron-de-test";

function cronRequest(auth?: string): NextRequest {
  return new Request("http://localhost/api/cron/x", {
    method: "POST",
    headers: auth ? { authorization: auth } : undefined,
  }) as unknown as NextRequest;
}

const ROUTES = [
  ["eod-report", eodPost],
  ["refresh-news", newsPost],
  ["backfill-market-history", backfillPost],
] as const;

describe("routes /api/cron — protection par CRON_SECRET", () => {
  test("CRON_SECRET absent du serveur → 503 (échec franc, pas de faux succès)", async () => {
    const previous = process.env.CRON_SECRET;
    delete process.env.CRON_SECRET;
    try {
      for (const [name, handler] of ROUTES) {
        const res = await handler(cronRequest(`Bearer ${SECRET}`));
        assert.equal(res.status, 503, name);
      }
    } finally {
      if (previous === undefined) delete process.env.CRON_SECRET;
      else process.env.CRON_SECRET = previous;
    }
  });

  test("jeton absent ou erroné → 401", async () => {
    const previous = process.env.CRON_SECRET;
    process.env.CRON_SECRET = SECRET;
    try {
      for (const [name, handler] of ROUTES) {
        const noHeader = await handler(cronRequest());
        assert.equal(noHeader.status, 401, `${name} sans en-tête`);
        const wrong = await handler(cronRequest("Bearer mauvais-jeton"));
        assert.equal(wrong.status, 401, `${name} mauvais jeton`);
      }
    } finally {
      if (previous === undefined) delete process.env.CRON_SECRET;
      else process.env.CRON_SECRET = previous;
    }
  });

  test("eod-report : bon jeton mais Resend non configuré → 200 skipped explicite", async () => {
    const snapshot = {
      CRON_SECRET: process.env.CRON_SECRET,
      RESEND_API_KEY: process.env.RESEND_API_KEY,
      EOD_REPORT_FROM: process.env.EOD_REPORT_FROM,
      EOD_REPORT_TO: process.env.EOD_REPORT_TO,
    };
    process.env.CRON_SECRET = SECRET;
    delete process.env.RESEND_API_KEY;
    delete process.env.EOD_REPORT_FROM;
    delete process.env.EOD_REPORT_TO;
    try {
      const res = await eodPost(cronRequest(`Bearer ${SECRET}`));
      assert.equal(res.status, 200);
      const json = (await res.json()) as { skipped?: boolean; reason?: string };
      assert.equal(json.skipped, true);
      assert.match(json.reason ?? "", /manquant/);
    } finally {
      for (const [key, value] of Object.entries(snapshot)) {
        if (value === undefined) delete process.env[key];
        else process.env[key] = value;
      }
    }
  });
});