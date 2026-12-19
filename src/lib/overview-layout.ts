/**
 * Ordre des widgets de la page « Vue d'ensemble » (/overview).
 *
 * Deux niveaux, stockés séparément (préférence locale au navigateur) :
 * - `blocks` : les grands blocs de la page (indices, performance/allocation, écart Disnat, actualités) ;
 * - `sections` : les sections internes au bloc « Performance & allocation »
 *   (allocation, performance, marché, contrôle).
 *
 * Module pur (aucun accès navigateur) : partagé entre composants serveur et client.
 */

export const OVERVIEW_LAYOUT_STORAGE_KEY = "disnatia.overview.layout.v1";

export const OVERVIEW_BLOCK_LABELS = {
  indices: "Indices de marché",
  performance: "Performance & allocation",
  drift: "Écart vs Disnat",
  news: "Actualités",
} as const;

export type OverviewBlockId = keyof typeof OVERVIEW_BLOCK_LABELS;

export const OVERVIEW_SECTION_LABELS = {
  allocation: "Allocation",
  performance: "Performance",
  marche: "Marché",
  controle: "Contrôle",
} as const;

export type OverviewSectionId = keyof typeof OVERVIEW_SECTION_LABELS;

export type OverviewLayout = {
  blocks: OverviewBlockId[];
  sections: OverviewSectionId[];
};

export const DEFAULT_OVERVIEW_BLOCK_ORDER: readonly OverviewBlockId[] = [
  "indices",
  "performance",
  "drift",
  "news",
];

export const DEFAULT_OVERVIEW_SECTION_ORDER: readonly OverviewSectionId[] = [
  "allocation",
  "performance",
  "marche",
  "controle",
];

export function defaultOverviewLayout(): OverviewLayout {
  return {
    blocks: [...DEFAULT_OVERVIEW_BLOCK_ORDER],
    sections: [...DEFAULT_OVERVIEW_SECTION_ORDER],
  };
}

/** Garde les ids connus, sans doublon, puis complète avec les manquants (ordre par défaut). */
function normalizeIds<T extends string>(known: readonly T[], raw: unknown): T[] {
  const out: T[] = [];
  if (Array.isArray(raw)) {
    for (const item of raw) {
      if (typeof item === "string" && (known as readonly string[]).includes(item)) {
        const id = item as T;
        if (!out.includes(id)) out.push(id);
      }
    }
  }
  for (const id of known) {
    if (!out.includes(id)) out.push(id);
  }
  return out;
}

/** Ordre valide quelle que soit la donnée stockée (JSON abîmé, ancienne version, ids inconnus…). */
export function normalizeOverviewLayout(raw: unknown): OverviewLayout {
  const source =
    raw && typeof raw === "object" ? (raw as { blocks?: unknown; sections?: unknown }) : {};
  return {
    blocks: normalizeIds(DEFAULT_OVERVIEW_BLOCK_ORDER, source.blocks),
    sections: normalizeIds(DEFAULT_OVERVIEW_SECTION_ORDER, source.sections),
  };
}

/**
 * Échange `id` avec son voisin (`direction` = -1 monter, +1 descendre).
 * Renvoie le tableau d'origine (même référence) si aucun déplacement n'est possible.
 */
export function moveInOrder<T>(order: readonly T[], id: T, direction: -1 | 1): readonly T[] {
  const from = order.indexOf(id);
  if (from < 0) return order;
  const to = from + direction;
  if (to < 0 || to >= order.length) return order;
  const next = [...order];
  const a = next[from]!;
  next[from] = next[to]!;
  next[to] = a;
  return next;
}
