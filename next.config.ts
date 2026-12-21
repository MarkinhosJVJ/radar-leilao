import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  // Postgres embutido (WASM) precisa rodar direto do node_modules.
  serverExternalPackages: ["@electric-sql/pglite", "playwright-core", "@sparticuz/chromium", "unpdf"],
  // Chromium para a Vercel (coletor da Sodré). Os pacotes vão inteiros: eles leem arquivos
  // por caminho montado em tempo de execução (browsers.json, binários), que o rastreador não vê.
  outputFileTracingIncludes: Object.fromEntries(
    ["/api/agendado", "/api/coletar", "/coletas", "/"].map((rota) => [
      rota,
      ["./node_modules/@sparticuz/chromium/**", "./node_modules/playwright-core/**"],
    ]),
  ),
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
