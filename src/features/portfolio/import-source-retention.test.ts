import assert from "node:assert/strict";
import { describe, test } from "node:test";
import {
  IMPORT_SOURCE_RETENTION_DAYS,
  importSourceRetentionCutoff,
} from "./import-source-retention";

const DAY_MS = 24 * 60 * 60 * 1000;

describe("importSourceRetentionCutoff", () => {
  test("retranche exactement N jours", () => {
    const now = new Date("2026-12-19T12:00:00.000Z");
    const cutoff = importSourceRetentionCutoff(now, 90);
    assert.equal(now.getTime() - cutoff.getTime(), 90 * DAY_MS);
  });

  test("défaut = IMPORT_SOURCE_RETENTION_DAYS", () => {
    const now = new Date("2026-12-19T12:00:00.000Z");
    const cutoff = importSourceRetentionCutoff(now);
    assert.equal(now.getTime() - cutoff.getTime(), IMPORT_SOURCE_RETENTION_DAYS * DAY_MS);
  });

  test("borne les valeurs invalides (0, négatif, NaN)", () => {
    const now = new Date("2026-12-19T12:00:00.000Z");
    assert.equal(now.getTime() - importSourceRetentionCutoff(now, 0).getTime(), 1 * DAY_MS);
    assert.equal(now.getTime() - importSourceRetentionCutoff(now, -5).getTime(), 1 * DAY_MS);
    assert.equal(
      now.getTime() - importSourceRetentionCutoff(now, Number.NaN).getTime(),
      IMPORT_SOURCE_RETENTION_DAYS * DAY_MS,
    );
  });
});
