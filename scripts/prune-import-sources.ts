/**
 * Purge manuelle des fichiers source bruts des imports plus vieux que la rétention
 * (par défaut 90 jours, surcharge : IMPORT_SOURCE_RETENTION_DAYS=30 pnpm retention:imports).
 * Même travail que la purge quotidienne du cron backfill-market-history.
 */
import { pruneImportSourceFiles } from "@/features/portfolio/import-source-retention";

async function main() {
  const raw = process.env.IMPORT_SOURCE_RETENTION_DAYS;
  const retentionDays = raw ? Number(raw) : undefined;
  const result = await pruneImportSourceFiles({ retentionDays });
  console.log(
    `[retention] ${result.pruned} fichier(s) source purgé(s) (imports antérieurs au ${result.cutoff}, rétention ${result.retentionDays} j)`,
  );
}

main().catch((error) => {
  console.error("[retention] échec :", error);
  process.exitCode = 1;
});
