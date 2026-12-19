import assert from "node:assert/strict";
import { describe, test } from "node:test";
import {
  cancelOverviewLayoutEdit,
  getOverviewLayoutSnapshot,
  moveOverviewBlock,
  moveOverviewSection,
  resetOverviewLayoutDraft,
  saveOverviewLayout,
  startOverviewLayoutEdit,
} from "@/app/(dashboard)/overview/overview-layout-store";
import { DEFAULT_OVERVIEW_BLOCK_ORDER, DEFAULT_OVERVIEW_SECTION_ORDER } from "./overview-layout";

/**
 * Machine d'état du mode « Réorganiser les widgets » (/overview).
 * Garde-fous vérifiés : hors édition aucun déplacement ; en édition brouillon seulement.
 */
describe("store de réorganisation /overview", () => {
  test("hors mode édition, aucun déplacement n'est appliqué", () => {
    const before = getOverviewLayoutSnapshot();
    moveOverviewBlock("news", -1);
    moveOverviewSection("controle", -1);
    assert.equal(getOverviewLayoutSnapshot(), before);
    assert.equal(getOverviewLayoutSnapshot().editing, false);
  });

  test("édition → brouillon seulement ; Annuler restaure l'ordre enregistré", () => {
    startOverviewLayoutEdit();
    assert.equal(getOverviewLayoutSnapshot().editing, true);
    moveOverviewBlock("news", -1);
    assert.deepEqual(getOverviewLayoutSnapshot().draft.blocks, [
      "indices",
      "performance",
      "news",
      "drift",
    ]);
    // L'ordre enregistré ne bouge pas tant que « Enregistrer » n'est pas cliqué.
    assert.deepEqual(getOverviewLayoutSnapshot().saved.blocks, [...DEFAULT_OVERVIEW_BLOCK_ORDER]);
    cancelOverviewLayoutEdit();
    const snap = getOverviewLayoutSnapshot();
    assert.equal(snap.editing, false);
    assert.deepEqual(snap.saved.blocks, [...DEFAULT_OVERVIEW_BLOCK_ORDER]);
    assert.deepEqual(snap.draft.blocks, [...DEFAULT_OVERVIEW_BLOCK_ORDER]);
  });

  test("Enregistrer applique le brouillon comme ordre enregistré", () => {
    startOverviewLayoutEdit();
    moveOverviewSection("controle", -1);
    saveOverviewLayout();
    const snap = getOverviewLayoutSnapshot();
    assert.equal(snap.editing, false);
    assert.deepEqual(snap.saved.sections, ["allocation", "performance", "controle", "marche"]);
    assert.deepEqual(snap.draft.sections, snap.saved.sections);
  });

  test("« Ordre par défaut » remet le brouillon sans toucher l'ordre enregistré", () => {
    startOverviewLayoutEdit();
    resetOverviewLayoutDraft();
    const snap = getOverviewLayoutSnapshot();
    assert.equal(snap.editing, true);
    assert.deepEqual(snap.draft.sections, [...DEFAULT_OVERVIEW_SECTION_ORDER]);
    assert.deepEqual(snap.saved.sections, ["allocation", "performance", "controle", "marche"]);
    cancelOverviewLayoutEdit();
  });

  test("Enregistrer hors édition ne fait rien", () => {
    const before = getOverviewLayoutSnapshot();
    saveOverviewLayout();
    resetOverviewLayoutDraft();
    assert.equal(getOverviewLayoutSnapshot(), before);
  });
});
