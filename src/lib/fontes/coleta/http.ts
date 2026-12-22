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

/**
 * Lê a página como UTF-8; os trechos que não são UTF-8 válido viram Latin-1.
 * Alguns sites (Sodré Santoro) misturam as duas codificações na mesma página.
 */
export function decodificar(bytes: Uint8Array): string {
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    let out = "";
    let i = 0;
    while (i < bytes.length) {
      const b = bytes[i];
      const n = b >= 0xf0 && b <= 0xf4 ? 4 : b >= 0xe0 ? 3 : b >= 0xc2 && b <= 0xdf ? 2 : 1;
      if (b < 0x80 || n === 1 || i + n > bytes.length) {
        out += String.fromCharCode(b);
        i++;
        continue;
      }
      let ok = true;
      for (let k = 1; k < n; k++) if ((bytes[i + k] & 0xc0) !== 0x80) ok = false;
      if (ok) {
        out += new TextDecoder().decode(bytes.subarray(i, i + n));
        i += n;
      } else {
        out += String.fromCharCode(b);
        i++;
      }
    }
    return out;
  }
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
  opts: { form?: Record<string, string>; tentativas?: number; timeoutMs?: number; accept?: string } = {},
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
          Accept: opts.accept ?? "text/html,application/xhtml+xml",
          "Accept-Language": "pt-BR,pt;q=0.9",
          ...(opts.form ? { "Content-Type": "application/x-www-form-urlencoded" } : {}),
        },
        redirect: "follow",
        signal: AbortSignal.timeout(opts.timeoutMs ?? 30_000),
        cache: "no-store",
      });
      if (res.status >= 500 || res.status === 429) throw new ErroSite(`${new URL(url).host} respondeu ${res.status}`, res.status);
      if (!res.ok) return Promise.reject(new ErroSite(`${new URL(url).host} respondeu ${res.status}`, res.status));
      return { html: decodificar(new Uint8Array(await res.arrayBuffer())), url: res.url || url };
    } catch (e) {
      erro = e;
      if (e instanceof ErroSite && e.status && e.status < 500 && e.status !== 429) throw e;
      await new Promise((r) => setTimeout(r, 1500 * (i + 1)));
    }
  }
  throw erro instanceof Error ? erro : new ErroSite(String(erro));
}

/** Baixa um arquivo (ex.: PDF do edital) com limite de tamanho. */
export async function baixarArquivo(url: string, opts: { maxBytes?: number; timeoutMs?: number } = {}): Promise<Uint8Array> {
  const max = opts.maxBytes ?? 15 * 1024 * 1024;
  await respeitarPausa(url);
  const res = await fetch(url, {
    headers: { "User-Agent": UA, Accept: "application/pdf,*/*" },
    redirect: "follow",
    signal: AbortSignal.timeout(opts.timeoutMs ?? 45_000),
    cache: "no-store",
  });
  if (!res.ok) throw new ErroSite(`${new URL(url).host} respondeu ${res.status}`, res.status);
  if (Number(res.headers.get("content-length") ?? 0) > max) throw new ErroSite("arquivo grande demais");
  const bytes = new Uint8Array(await res.arrayBuffer());
  if (bytes.length > max) throw new ErroSite("arquivo grande demais");
  return bytes;
}
