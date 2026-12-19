import { timingSafeEqual } from "node:crypto";

/**
 * Comparaison de secrets en temps constant (mot de passe de site, jeton d'import, CRON_SECRET).
 * Les deux chaînes sont hachées en UTF-8 ; des longueurs différentes répondent tout de suite `false`.
 */
export function safeEqual(submitted: string, expected: string): boolean {
  const a = Buffer.from(submitted, "utf8");
  const b = Buffer.from(expected, "utf8");
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

/** `Authorization: Bearer <secret>` comparé en temps constant. */
export function hasValidBearerToken(request: Request, secret: string | null | undefined): boolean {
  const expected = secret?.trim();
  if (!expected) return false;
  const header = request.headers.get("authorization") ?? "";
  const match = /^Bearer\s+(.+)$/i.exec(header);
  if (!match) return false;
  return safeEqual(match[1]!.trim(), expected);
}

type RateBucket = { count: number; resetAt: number };

const buckets = new Map<string, RateBucket>();
const MAX_BUCKETS = 5_000;

/**
 * Limiteur de débit en mémoire (par instance serverless) : suffisant pour freiner
 * un bruteforce sur le verrou de site. Retourne `ok: false` une fois `limit` atteint.
 */
export function rateLimit(
  key: string,
  limit: number,
  windowMs: number,
  now = Date.now(),
): { ok: boolean; retryAfterSeconds: number } {
  if (buckets.size > MAX_BUCKETS) buckets.clear();
  const existing = buckets.get(key);
  if (!existing || existing.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    return { ok: true, retryAfterSeconds: 0 };
  }
  existing.count += 1;
  if (existing.count > limit) {
    return { ok: false, retryAfterSeconds: Math.max(1, Math.ceil((existing.resetAt - now) / 1000)) };
  }
  return { ok: true, retryAfterSeconds: 0 };
}

/** IP cliente derrière le proxy Vercel (premier élément de `x-forwarded-for`). */
export function clientIpFromRequest(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first;
  }
  return request.headers.get("x-real-ip")?.trim() || "inconnu";
}

const PRIVATE_IPV4 =
  /^(?:10\.|127\.|0\.|169\.254\.|192\.168\.|172\.(?:1[6-9]|2\d|3[01])\.|100\.(?:6[4-9]|[7-9]\d|1[01]\d|12[0-7])\.)/;

/**
 * Refuse tout ce qui n'est pas une URL http(s) publique : bloque les métadonnées cloud
 * et le réseau interne (SSRF) pour les flux RSS saisis à la main.
 */
export function assertPublicHttpUrl(raw: string): URL {
  let url: URL;
  try {
    url = new URL(raw.trim());
  } catch {
    throw new Error("URL invalide.");
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") {
    throw new Error("Seules les URL http(s) sont autorisées.");
  }
  if (url.username || url.password) {
    throw new Error("URL avec identifiants refusée.");
  }
  const host = url.hostname.toLowerCase();
  if (
    !host ||
    host === "localhost" ||
    host.endsWith(".localhost") ||
    host.endsWith(".local") ||
    host.endsWith(".internal") ||
    host.includes(":") || // littéraux IPv6 (::1, fd00::…)
    PRIVATE_IPV4.test(host)
  ) {
    throw new Error("Hôte interne ou privé refusé.");
  }
  return url;
}

/** Variante booléenne pour Zod (`refine`). */
export function isPublicHttpUrl(raw: string): boolean {
  try {
    assertPublicHttpUrl(raw);
    return true;
  } catch {
    return false;
  }
}
