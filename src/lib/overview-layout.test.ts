import assert from "node:assert/strict";
import { describe, test } from "node:test";
import {
  DEFAULT_OVERVIEW_BLOCK_ORDER,
  DEFAULT_OVERVIEW_SECTION_ORDER,
  defaultOverviewLayout,
  moveInOrder,
  normalizeOverviewLayout,
} from "./overview-layout";

describe("normalizeOverviewLayout", () => {
  test("données absentes ou invalides → ordre par défaut", () => {
    assert.deepEqual(normalizeOverviewLayout(undefined), defaultOverviewLayout());
    assert.deepEqual(normalizeOverviewLayout(null), defaultOverviewLayout());
    assert.deepEqual(normalizeOverviewLayout("pas un objet"), defaultOverviewLayout());
    assert.deepEqual(normalizeOverviewLayout({ blocks: 42, sections: {} }), defaultOverviewLayout());
  });

  test("conserve un ordre valide", () => {
    const layout = normalizeOverviewLayout({
      blocks: ["news", "performance", "indices", "drift"],
      sections: ["controle", "performance", "allocation", "marche"],
    });
    assert.deepEqual(layout.blocks, ["news", "performance", "indices", "drift"]);
    assert.deepEqual(layout.sections, ["controle", "performance", "allocation", "marche"]);
  });

  test("écarte les ids inconnus, dédoublonne et complète les manquants", () => {
    const layout = normalizeOverviewLayout({
      blocks: ["news", "inconnu", "news", 3],
      sections: ["marche"],
    });
    assert.deepEqual(layout.blocks, ["news", "indices", "performance", "drift"]);
    assert.deepEqual(layout.sections, ["marche", "allocation", "performance", "controle"]);
    assert.equal(layout.blocks.length, DEFAULT_OVERVIEW_BLOCK_ORDER.length);
    assert.equal(layout.sections.length, DEFAULT_OVERVIEW_SECTION_ORDER.length);
  });
});

describe("moveInOrder", () => {
  const base = ["a", "b", "c"] as const;

  test("monte et descend un élément", () => {
    assert.deepEqual(moveInOrder(base, "b", -1), ["b", "a", "c"]);
    assert.deepEqual(moveInOrder(base, "b", 1), ["a", "c", "b"]);
  });

  test("ne modifie pas l'ordre aux bornes (même référence)", () => {
    assert.equal(moveInOrder(base, "a", -1), base);
    assert.equal(moveInOrder(base, "c", 1), base);
  });

  test("id inconnu → ordre inchangé (même référence)", () => {
    assert.equal(moveInOrder(base, "z", 1), base);
  });
});
