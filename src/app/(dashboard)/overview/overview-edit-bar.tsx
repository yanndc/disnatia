"use client";

import { ArrowDown, ArrowUp } from "lucide-react";

/**
 * Barre d'édition d'un widget (affichée uniquement en mode « Réorganiser »).
 * Déplacement par boutons explicites (pas de glisser-déposer) : impossible de bouger un
 * widget par erreur, et utilisable au clavier / sur mobile.
 */
export function OverviewEditBar({
  label,
  position,
  total,
  onMove,
}: {
  label: string;
  position: number;
  total: number;
  onMove: (direction: -1 | 1) => void;
}) {
  const atStart = position === 0;
  const atEnd = position === total - 1;
  const buttonClass =
    "inline-flex size-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 transition-colors hover:bg-slate-50 disabled:pointer-events-none disabled:opacity-40";

  return (
    <div className="mb-2 flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 shadow-sm">
      <span className="flex min-w-0 items-center gap-2 text-xs font-semibold text-slate-700">
        <span className="shrink-0 rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium tabular-nums text-slate-500">
          {position + 1}/{total}
        </span>
        <span className="truncate">{label}</span>
      </span>
      <span className="flex shrink-0 items-center gap-1">
        <button
          type="button"
          onClick={() => onMove(-1)}
          disabled={atStart}
          aria-label={`Monter « ${label} »`}
          title="Monter"
          className={buttonClass}
        >
          <ArrowUp className="size-4" />
        </button>
        <button
          type="button"
          onClick={() => onMove(1)}
          disabled={atEnd}
          aria-label={`Descendre « ${label} »`}
          title="Descendre"
          className={buttonClass}
        >
          <ArrowDown className="size-4" />
        </button>
      </span>
    </div>
  );
}
