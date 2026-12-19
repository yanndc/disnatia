"use client";

import { useEffect } from "react";
import { ArrowDownUp, RotateCcw, Save, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  cancelOverviewLayoutEdit,
  resetOverviewLayoutDraft,
  saveOverviewLayout,
  startOverviewLayoutEdit,
  useOverviewLayoutState,
} from "./overview-layout-store";

/**
 * Bouton d'entrée en mode « Réorganiser les widgets » + barre Enregistrer / Annuler.
 * Hors édition, seul ce bouton est visible : aucun contrôle de déplacement n'existe.
 */
export function OverviewLayoutToolbar() {
  const { editing } = useOverviewLayoutState();

  useEffect(() => {
    if (!editing) return;
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") cancelOverviewLayoutEdit();
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [editing]);

  if (!editing) {
    return (
      <Button
        type="button"
        variant="secondary"
        onClick={() => startOverviewLayoutEdit()}
        className="h-9 gap-1.5 px-3 text-xs"
        title="Réorganiser l’ordre des widgets de la page"
      >
        <ArrowDownUp className="size-3.5" />
        Réorganiser les widgets
      </Button>
    );
  }

  return (
    <div
      role="group"
      aria-label="Édition de l’ordre des widgets"
      className="flex flex-wrap items-center justify-end gap-2 rounded-xl border border-amber-200 bg-amber-50/70 px-3 py-2"
    >
      <span className="text-[11px] text-amber-800">
        Mode édition : déplace avec ↑ ↓, puis « Enregistrer » (rien n’est modifié avant).
      </span>
      <Button
        type="button"
        variant="ghost"
        onClick={() => resetOverviewLayoutDraft()}
        className="h-8 gap-1.5 px-2 text-xs"
        title="Remettre l’ordre par défaut (à enregistrer ensuite)"
      >
        <RotateCcw className="size-3.5" />
        Ordre par défaut
      </Button>
      <Button
        type="button"
        variant="ghost"
        onClick={() => cancelOverviewLayoutEdit()}
        className="h-8 gap-1.5 px-2 text-xs"
        title="Annuler sans rien enregistrer (Échap)"
      >
        <X className="size-3.5" />
        Annuler
      </Button>
      <Button
        type="button"
        onClick={() => saveOverviewLayout()}
        className="h-8 gap-1.5 px-3 text-xs"
      >
        <Save className="size-3.5" />
        Enregistrer
      </Button>
    </div>
  );
}
