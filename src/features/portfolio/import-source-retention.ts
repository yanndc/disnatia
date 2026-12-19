import { prisma } from "@/lib/db/prisma";

/**
 * Durée de conservation (jours) des fichiers source bruts des imports (relevés Disnat en BYTEA).
 * Au-delà, seuls les octets bruts sont purgés : positions, transactions et comptes restent intacts.
 */
export const IMPORT_SOURCE_RETENTION_DAYS = 90;

export type PruneImportSourcesResult = {
  retentionDays: number;
  cutoff: string;
  pruned: number;
};

/** Borne de purge : `now - retentionDays` (au moins 1 jour, valeur non numérique → défaut). */
export function importSourceRetentionCutoff(
  now: Date,
  retentionDays: number = IMPORT_SOURCE_RETENTION_DAYS,
): Date {
  const days = Number.isFinite(retentionDays)
    ? Math.max(1, Math.floor(retentionDays))
    : IMPORT_SOURCE_RETENTION_DAYS;
  return new Date(now.getTime() - days * 24 * 60 * 60 * 1000);
}

/**
 * Purge les octets bruts des imports plus vieux que `retentionDays` :
 * `sourceFileContent = NULL`, `sourceFileKept = false`.
 * Idempotent : ne touche que les lignes qui ont encore leur fichier.
 */
export async function pruneImportSourceFiles(
  options: { retentionDays?: number; now?: Date } = {},
): Promise<PruneImportSourcesResult> {
  const now = options.now ?? new Date();
  const retentionDays = Number.isFinite(options.retentionDays)
    ? Math.max(1, Math.floor(options.retentionDays as number))
    : IMPORT_SOURCE_RETENTION_DAYS;
  const cutoff = importSourceRetentionCutoff(now, retentionDays);

  const result = await prisma.portfolioImport.updateMany({
    where: { importedAt: { lt: cutoff }, sourceFileKept: true },
    data: { sourceFileContent: null, sourceFileKept: false },
  });

  return { retentionDays, cutoff: cutoff.toISOString(), pruned: result.count };
}
