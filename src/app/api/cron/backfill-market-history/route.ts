import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { backfillMarketHistory } from "@/features/portfolio/backfill-market-history";
import { pruneImportSourceFiles } from "@/features/portfolio/import-source-retention";
import { getPerformanceIndicatorPayload } from "@/features/portfolio/performance-indicator-queries";
import {
  checkSessionDataIntegrity,
  notifySessionIntegrityFailure,
  repairSessionDataForExpectedSession,
} from "@/features/portfolio/session-data-integrity";
import { hasValidBearerToken } from "@/lib/security";

export const maxDuration = 300;

function verifyCronSecret(request: NextRequest): boolean {
  return hasValidBearerToken(request, process.env.CRON_SECRET);
}

export async function POST(request: NextRequest) {
  if (!process.env.CRON_SECRET?.trim()) {
    return NextResponse.json({ error: "CRON_SECRET manquant sur le serveur." }, { status: 503 });
  }
  if (!verifyCronSecret(request)) {
    return NextResponse.json({ error: "Non autorisé" }, { status: 401 });
  }

  const force = request.nextUrl.searchParams.get("force") === "1";

  try {
    const result = await backfillMarketHistory({
      force,
      recomputeDailyValues: true,
      recomputeDailyValuesDays: 60,
      recomputeSessionGains: true,
      recomputeSessionGainsDays: 60,
      ensureDailyHoldings: true,
    });
    let integrity = await checkSessionDataIntegrity();
    if (!integrity.ok) {
      await repairSessionDataForExpectedSession();
      integrity = await checkSessionDataIntegrity();
    }
    if (!integrity.ok) {
      await notifySessionIntegrityFailure("cron:backfill-market-history", integrity).catch(
        () => {
          /* best effort; on renvoie quand meme l'echec */
        },
      );
      return NextResponse.json(
        {
          ok: false,
          error: "integrity_check_failed",
          message: "Integrite seance invalide apres backfill.",
          issues: integrity.issues,
          metrics: integrity.metrics,
        },
        { status: 500 },
      );
    }
    await getPerformanceIndicatorPayload({ includeCashLedger: false }).catch((cause) => {
      console.warn("[cron:backfill-market-history] performance snapshots", cause);
    });
    // Rétention : purge quotidienne des fichiers source bruts au-delà de la durée conservée.
    const importSources = await pruneImportSourceFiles().catch((cause) => {
      console.warn("[cron:backfill-market-history] purge fichiers source", cause);
      return null;
    });
    return NextResponse.json({
      ...result,
      importSourceFilesPruned: importSources?.pruned ?? 0,
    });
  } catch (cause) {
    const message =
      cause instanceof Error
        ? cause.message
        : "Échec du backfill historique de marché.";
    return NextResponse.json({ ok: false, error: message }, { status: 500 });
  }
}
