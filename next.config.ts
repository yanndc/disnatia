import { execSync } from "node:child_process";
import type { NextConfig } from "next";
import pkg from "./package.json";

/**
 * Métadonnées de build exposées à l'UI (badge de version en bas de la sidebar).
 * Sur Vercel le SHA vient de l'environnement ; en local on interroge git, sinon `dev`.
 */
function gitCommitShort(): string {
  const fromVercel = process.env.VERCEL_GIT_COMMIT_SHA?.trim();
  if (fromVercel) return fromVercel.slice(0, 7);
  try {
    return execSync("git rev-parse --short HEAD", {
      stdio: ["ignore", "pipe", "ignore"],
    })
      .toString()
      .trim();
  } catch {
    return "";
  }
}

const nextConfig: NextConfig = {
  env: {
    NEXT_PUBLIC_APP_VERSION: pkg.version,
    NEXT_PUBLIC_GIT_COMMIT: gitCommitShort(),
    NEXT_PUBLIC_BUILD_TIME: new Date().toISOString(),
  },
  /**
   * En-têtes de sécurité appliqués à toutes les réponses (pages et API).
   * Pas de CSP ici : les styles inline de Recharts/Tailwind et le favori `javascript:`
   * demanderaient une allowlist fine ; à ajouter en mode Report-Only si besoin.
   */
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Frame-Options", value: "DENY" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          {
            key: "Permissions-Policy",
            value: "camera=(), microphone=(), geolocation=(), payment=()",
          },
          {
            key: "Strict-Transport-Security",
            value: "max-age=31536000; includeSubDomains",
          },
        ],
      },
    ];
  },
};

export default nextConfig;

