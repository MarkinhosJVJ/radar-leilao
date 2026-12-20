/**
 * Acesso aos sites dos leiloeiros: navegador comum, tempo limite,
 * nova tentativa em falha temporária e uma pausa entre pedidos para não sobrecarregar o site.
 */
const UA =
  "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36 RadarLeilao/1.0";

const ultimoPedido = new Map<string, number>();
const PAUSA_MS = Number(process.env.COLETA_PAUSA_MS ?? 700);

async function respeitarPausa(url: string) {
  const host = new URL(url).host;
  const espera = (ultimoPedido.get(host) ?? 0) + PAUSA_MS - Date.now();
  if (espera > 0) await new Promise((r) => setTimeout(r, espera));
  ultimoPedido.set(host, Date.now());
}

export class ErroSite extends Error {
  constructor(
    message: string,
    readonly status?: number,
  ) {
    super(message);
  }
}

export async function baixar(
  url: string,
  opts: { form?: Record<string, string>; tentativas?: number; timeoutMs?: number } = {},
): Promise<{ html: string; url: string }> {
  const tentativas = opts.tentativas ?? 3;
  let erro: unknown;
  for (let i = 0; i < tentativas; i++) {
    await respeitarPausa(url);
    try {
      const res = await fetch(url, {
        method: opts.form ? "POST" : "GET",
        body: opts.form ? new URLSearchParams(opts.form) : undefined,
        headers: {
          "User-Agent": UA,
          Accept: "text/html,application/xhtml+xml",
          "Accept-Language": "pt-BR,pt;q=0.9",
          ...(opts.form ? { "Content-Type": "application/x-www-form-urlencoded" } : {}),
        },
        redirect: "follow",
        signal: AbortSignal.timeout(opts.timeoutMs ?? 30_000),
        cache: "no-store",
      });
      if (res.status >= 500 || res.status === 429) throw new ErroSite(`${new URL(url).host} respondeu ${res.status}`, res.status);
      if (!res.ok) return Promise.reject(new ErroSite(`${new URL(url).host} respondeu ${res.status}`, res.status));
      return { html: await res.text(), url: res.url || url };
    } catch (e) {
      erro = e;
      if (e instanceof ErroSite && e.status && e.status < 500 && e.status !== 429) throw e;
      await new Promise((r) => setTimeout(r, 1500 * (i + 1)));
    }
  }
  throw erro instanceof Error ? erro : new ErroSite(String(erro));
}
