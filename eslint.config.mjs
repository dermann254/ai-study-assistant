import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

export default defineConfig([
  ...nextVitals,
  ...nextTs,
  globalIgnores([".next/**", ".next-*/**", ".next-verification/**", ".cache/**", ".freebuff/**", "out/**", "build/**", "next-env.d.ts", "data/**", "public/pdf.worker.min.mjs", "public/pdf-wasm/**"]),
]);
