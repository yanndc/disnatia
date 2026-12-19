"use client";

import { Fragment, type ReactNode } from "react";
import type { OverviewBlockId } from "@/lib/overview-layout";
import { OverviewEditBar } from "./overview-edit-bar";
import { moveOverviewBlock, useOverviewLayoutState } from "./overview-layout-store";

export type OverviewBlockWidget = {
  id: OverviewBlockId;
  label: string;
  /** Contenu rendu côté serveur (passé en prop : les composants serveur restent serveur). */
  node: ReactNode;
};

/**
 * Widgets de premier niveau de la page Vue d'ensemble, dans l'ordre enregistré.
 * Hors mode édition, rendu identique à avant : aucun contrôle, aucun déplacement possible.
 */
export function OverviewBlocks({ widgets }: { widgets: OverviewBlockWidget[] }) {
  const { editing, saved, draft } = useOverviewLayoutState();
  const byId = new Map(widgets.map((widget) => [widget.id, widget]));
  const order = editing ? draft.blocks : saved.blocks;

  return (
    <div className="space-y-6">
      {order.map((id, index) => {
        const widget = byId.get(id);
        if (!widget) return null;

        if (!editing) {
          return <Fragment key={id}>{widget.node}</Fragment>;
        }

        return (
          <div
            key={id}
            className="rounded-2xl border-2 border-dashed border-amber-300 bg-amber-50/20 p-2 sm:p-3"
          >
            <OverviewEditBar
              label={widget.label}
              position={index}
              total={order.length}
              onMove={(direction) => moveOverviewBlock(id, direction)}
            />
            {widget.node}
          </div>
        );
      })}
    </div>
  );
}
