import type { Browser, Page } from "playwright-core";

/**
 * Navegador de verdade (Chromium sem janela) para sites que só mostram os lotes depois de carregar a página.
 * Na Vercel usa o Chromium próprio para funções serverless; no computador, o Chromium do Playwright.
 * Só carrega o domínio pedido: imagens, fontes e rastreadores de terceiros ficam de fora (mais rápido e leve).
 * `escutar` começa antes de a página abrir: serve para ler os dados que ela carrega.
 */
export async function comNavegador<T>(dominio: string, fn: (abrir: (url: string, escutar?: (page: Page) => Promise<void>) => Promise<Page>) => Promise<T>): Promise<T> {
  const { chromium } = await import("playwright-core");
  let browser: Browser;
  if (process.env.VERCEL) {
    const sparticuz = (await import("@sparticuz/chromium")).default;
    browser = await chromium.launch({ executablePath: await sparticuz.executablePath(), args: sparticuz.args, headless: true });
  } else {
    browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined, headless: true });
  }
  try {
    const ctx = await browser.newContext({ locale: "pt-BR", viewport: { width: 1366, height: 900 } });
    await ctx.route("**/*", (route) => {
      const req = route.request();
      const host = new URL(req.url()).hostname;
      const doSite = host === dominio || host.endsWith("." + dominio);
      if (!doSite || ["image", "font", "media"].includes(req.resourceType())) return route.abort();
      return route.continue();
    });
    const abrir = async (url: string, escutar?: (page: Page) => Promise<void>) => {
      const page = await ctx.newPage();
      const escuta = escutar?.(page);
      const res = await page.goto(url, { waitUntil: "domcontentloaded", timeout: 45_000 });
      // Site recusou (ex.: 403 da proteção contra robôs): erro claro, sem tentar contornar.
      if (res && res.status() >= 400) {
        throw new Error(
          res.status() === 403 || res.status() === 429
            ? `${dominio} recusou o acesso automático (HTTP ${res.status()}). Não é contornado: os lotes desta fonte entram por importação manual.`
            : `${dominio} respondeu HTTP ${res.status()}.`,
        );
      }
      await escuta;
      return page;
    };
    return await fn(abrir);
  } finally {
    await browser.close().catch(() => {});
  }
}
