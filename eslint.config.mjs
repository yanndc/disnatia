import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    // Hors application : code généré, service worker compilé, scripts Node (CommonJS),
    // pages Disnat sauvegardées (docs/) et dossiers d'outils/IDE.
    "src/generated/**",
    "public/sw.js",
    "public/swe-worker*",
    "scripts/**",
    "docs/**",
    ".agents/**",
    ".claude/**",
    ".continue/**",
    ".cursor/**",
    ".kilocode/**",
    ".pnpm-store/**",
    ".vercel/**",
  ]),
]);

export default eslintConfig;
