import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { runNewsIngestion } from "@/features/news/ingest-news";
import { hasValidBearerToken } from "@/lib/security";

export const maxDuration = 300;

function verifyCronSecret(request: NextRequest): boolean {
  return hasValidBearerToken(request, process.env.CRON_SECRET);
}

/**
 * Ingestion du fil de nouvelles (RSS/Atom → base + scoring portefeuille).
 * Déclenché par `.github/workflows/news-refresh-cron.yml` (CRON_SECRET).
 */
export async function POST(request: NextRequest) {
  if (!process.env.CRON_SECRET?.trim()) {
    // Erreur franche (et non 200 « skipped ») : un cron mal configuré doit échouer visiblement.
    return NextResponse.json({ error: "CRON_SECRET manquant sur le serveur." }, { status: 503 });
  }
  if (!verifyCronSecret(request)) {
    return NextResponse.json({ error: "Non autorisé" }, { status: 401 });
  }

  try {
    const result = await runNewsIngestion();
    return NextResponse.json(result);
  } catch (cause) {
    const message = cause instanceof Error ? cause.message : "Échec de l'ingestion";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
