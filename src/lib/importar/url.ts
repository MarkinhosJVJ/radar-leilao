import * as cheerio from "cheerio";
import { buscarPublico } from "./rede";
import { extrairDoTexto, type Extraido } from "./extrair";

export type ImportadoUrl = Extraido & {
  url: string;
  descricao: string;
  fotos: { url: string }[];
  editalUrl?: string;
};

/**
 * Importa qualquer página de lote: baixa o HTML, tira o texto visível,
 * fotos e link do edital, e passa o texto pelo extrator.
 */
export async function importarDeUrl(url: string): Promise<ImportadoUrl> {
  const res = await buscarPublico(url, {
    headers: { "User-Agent": "Mozilla/5.0 (compatible; RadarLeilao/1.0)", Accept: "text/html" },
    signal: AbortSignal.timeout(25_000),
  });
  if (!res.ok) throw new Error(`O site respondeu ${res.status}`);
  return lerPaginaLote(await res.text(), res.url || url);
}

export function lerPaginaLote(html: string, url: string): ImportadoUrl {
  const $ = cheerio.load(html);
  const abs = (h?: string) => {
    try {
      return h ? new URL(h, url).toString() : undefined;
    } catch {
      return undefined;
    }
  };

  const titulo =
    $('meta[property="og:title"]').attr("content")?.trim() || $("h1").first().text().trim() || $("title").text().trim();

  const fotos = new Set<string>();
  const og = abs($('meta[property="og:image"]').attr("content"));
  if (og) fotos.add(og);
  $("img").each((_, img) => {
    const src = abs($(img).attr("data-src") || $(img).attr("src"));
    if (!src || !/\.(jpe?g|png|webp)(\?|$)/i.test(src)) return;
    if (/logo|icon|banner|sprite|avatar|whats|facebook|instagram/i.test(src)) return;
    fotos.add(src);
  });

  const editalUrl = $("a")
    .filter((_, a) => /edital/i.test($(a).text() + ($(a).attr("href") ?? "")))
    .map((_, a) => abs($(a).attr("href")))
    .get()
    .find(Boolean);

  $("script, style, noscript, svg, header nav, footer").remove();
  const texto = $("body")
    .text()
    .split("\n")
    .map((l) => l.replace(/\s+/g, " ").trim())
    .filter(Boolean)
    .join("\n");

  const extraido = extrairDoTexto(`${titulo}\n${texto}`);
  return {
    ...extraido,
    titulo: titulo || extraido.titulo,
    url,
    descricao: texto.slice(0, 20_000),
    fotos: [...fotos].slice(0, 12).map((u) => ({ url: u })),
    editalUrl,
  };
}
