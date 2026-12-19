"use client";

import { useSyncExternalStore } from "react";
import {
  defaultOverviewLayout,
  moveInOrder,
  normalizeOverviewLayout,
  OVERVIEW_LAYOUT_STORAGE_KEY,
  type OverviewBlockId,
  type OverviewLayout,
  type OverviewSectionId,
} from "@/lib/overview-layout";

/**
 * État du mode « Réorganiser les widgets » de la page Vue d'ensemble.
 *
 * Garde-fous anti-déplacement accidentel :
 * - aucun déplacement n'est possible hors du mode édition (les boutons n'existent qu'en édition) ;
 * - en édition, les déplacements modifient un brouillon ; rien n'est enregistré avant « Enregistrer » ;
 * - « Annuler » (ou Échap) jette le brouillon, « Enregistrer » persiste dans localStorage.
 */

export type OverviewLayoutState = {
  editing: boolean;
  saved: OverviewLayout;
  draft: OverviewLayout;
};

function readStoredLayout(): OverviewLayout {
  if (typeof window === "undefined") return defaultOverviewLayout();
  try {
    const raw = window.localStorage.getItem(OVERVIEW_LAYOUT_STORAGE_KEY);
    if (!raw) return defaultOverviewLayout();
    return normalizeOverviewLayout(JSON.parse(raw));
  } catch {
    return defaultOverviewLayout();
  }
}

const initialSaved = readStoredLayout();

let state: OverviewLayoutState = {
  editing: false,
  saved: initialSaved,
  draft: initialSaved,
};

/** Snapshot rendu serveur / hydratation : ordre par défaut, hors édition. */
const SERVER_SNAPSHOT: OverviewLayoutState = {
  editing: false,
  saved: defaultOverviewLayout(),
  draft: defaultOverviewLayout(),
};

const listeners = new Set<() => void>();

function emit(): void {
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function getOverviewLayoutSnapshot(): OverviewLayoutState {
  return state;
}

export function getOverviewLayoutServerSnapshot(): OverviewLayoutState {
  return SERVER_SNAPSHOT;
}

export function useOverviewLayoutState(): OverviewLayoutState {
  return useSyncExternalStore(
    subscribe,
    getOverviewLayoutSnapshot,
    getOverviewLayoutServerSnapshot,
  );
}

/** Entre en mode édition avec un brouillon de l'ordre enregistré (rien n'est encore modifié). */
export function startOverviewLayoutEdit(): void {
  if (state.editing) return;
  state = {
    editing: true,
    saved: state.saved,
    draft: { blocks: [...state.saved.blocks], sections: [...state.saved.sections] },
  };
  emit();
}

/** Quitte le mode édition sans rien enregistrer. */
export function cancelOverviewLayoutEdit(): void {
  if (!state.editing) return;
  state = { editing: false, saved: state.saved, draft: state.saved };
  emit();
}

/** Enregistre le brouillon (localStorage) et quitte le mode édition. */
export function saveOverviewLayout(): void {
  if (!state.editing) return;
  const saved: OverviewLayout = {
    blocks: [...state.draft.blocks],
    sections: [...state.draft.sections],
  };
  try {
    window.localStorage.setItem(OVERVIEW_LAYOUT_STORAGE_KEY, JSON.stringify(saved));
  } catch {
    /* stockage indisponible : l'ordre reste en mémoire pour la session */
  }
  state = { editing: false, saved, draft: saved };
  emit();
}

/** Remet le brouillon dans l'ordre par défaut (toujours en mode édition : rien n'est persisté). */
export function resetOverviewLayoutDraft(): void {
  if (!state.editing) return;
  state = { ...state, draft: defaultOverviewLayout() };
  emit();
}

/** Déplace un bloc — ignoré hors mode édition. */
export function moveOverviewBlock(id: OverviewBlockId, direction: -1 | 1): void {
  if (!state.editing) return;
  const next = moveInOrder(state.draft.blocks, id, direction);
  if (next === state.draft.blocks) return;
  state = { ...state, draft: { ...state.draft, blocks: [...next] } };
  emit();
}

/** Déplace une section interne — ignoré hors mode édition. */
export function moveOverviewSection(id: OverviewSectionId, direction: -1 | 1): void {
  if (!state.editing) return;
  const next = moveInOrder(state.draft.sections, id, direction);
  if (next === state.draft.sections) return;
  state = { ...state, draft: { ...state.draft, sections: [...next] } };
  emit();
}
