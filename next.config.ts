import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  // Postgres embutido (WASM) precisa rodar direto do node_modules.
  serverExternalPackages: ["@electric-sql/pglite", "playwright-core", "@sparticuz/chromium"],
  // Chromium para a Vercel (coletor da Sodré): os binários compactados vão junto com a função.
  outputFileTracingIncludes: {
    "/api/agendado": ["./node_modules/@sparticuz/chromium/bin/**"],
    "/api/coletar": ["./node_modules/@sparticuz/chromium/bin/**"],
    "/coletas": ["./node_modules/@sparticuz/chromium/bin/**"],
    "/": ["./node_modules/@sparticuz/chromium/bin/**"],
  },
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
