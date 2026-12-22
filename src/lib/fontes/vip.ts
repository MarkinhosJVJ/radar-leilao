import * as cheerio from "cheerio";
import { extrairNumeroCNJ } from "@/lib/fontes/esaj";
import { extrairDoTexto } from "@/lib/importar/extrair";
import type { LoteColetado } from "./coleta/tipos";
import { cidadeUf, completar, definidos, linhas } from "./coleta/util";

/**
 * Leilão VIP (leilaovip.com.br, os judiciais da VIP Leilões).
 * O site barra acesso automático, então quem abre as páginas é o navegador da pessoa
 * (botão "Enviar ao Radar" nos favoritos) e manda o HTML de cada lote para o radar.
 */
export const VIP = { slug: "leilaovip", nome: "Leilão VIP", site: "https://www.leilaovip.com.br" };

export function urlDoVip(url: string): boolean {
  try {
    const u = new URL(url);
    return u.protocol === "https:" && /(^|\.)leilaovip\.com\.br$/.test(u.hostname) && u.pathname.startsWith("/evento/anuncio/");
  } catch {
    return false;
  }
}

/** HTML do <main> da página do lote → veículo, ou null se não for leilão judicial. */
export function lerLoteVip(url: string, html: string): LoteColetado | null {
  const $ = cheerio.load(html);
  const ls = linhas($);
  const texto = ls.join("\n");
  if (!/tipo de leil[ãa]o:?\s*judicial/i.test(texto.replace(/\n/g, " "))) return null;

  const cabecalho = ls.find((l) => /^LOTE\s*\d+\s*:/i.test(l)) ?? "";
  // A descrição de verdade vem depois do segundo "Descrição" (o primeiro é a aba).
  const iDesc = ls.lastIndexOf("Descrição");
  const fimDesc = ls.findIndex((l, i) => i > iDesc && /^Nos leil[õo]es judiciais, de qualquer natureza/i.test(l));
  const descricao = ls.slice(iDesc + 1, fimDesc > 0 ? fimDesc : undefined).join("\n");

  const e = extrairDoTexto(`${cabecalho}\n${texto}`);
  // "Cidade: CAMPINAS Estado: SP CEP: ..."
  const loc = /Cidade:\s*(.+?)\s+Estado:\s*([A-Z]{2})\b/i.exec(texto.replace(/\n/g, " "));
  const local = loc ? cidadeUf(`${loc[1]}/${loc[2].toUpperCase()}`) : {};

  const fotos = $("img")
    .map((_, img) => $(img).attr("src") || $(img).attr("data-src") || "")
    .get()
    .filter((u) => /uploads-publico\.leilaovip\.com\.br\/.+\.(jpe?g|png|webp)/i.test(u));
  const editalUrl = $("a[href]")
    .filter((_, a) => /^\s*edital\s*$/i.test($(a).text()))
    .first()
    .attr("href");

  const marcaModelo = e.marca && e.modelo ? `${e.marca} ${e.modelo}` : cabecalho.replace(/^LOTE\s*\d+\s*:\s*/i, "");
  const ano = e.anoFabricacao && e.anoModelo ? ` ${e.anoFabricacao}/${e.anoModelo}` : e.anoModelo ? ` ${e.anoModelo}` : "";
  const id = /-(\d+)\/?$/.exec(new URL(url).pathname)?.[1] ?? url;

  return {
    idExterno: `vip-${id}`,
    url: url.split("?")[0],
    titulo: `${marcaModelo}${e.marca && e.modelo ? ano : ""}`.trim() || "Veículo em leilão judicial",
    descricao,
    fotos: [...new Set(fotos)],
    editalUrl: editalUrl?.startsWith("https://") ? editalUrl : undefined,
    campos: completar(definidos({ ...local, processo: extrairNumeroCNJ(texto) ?? undefined }), e),
  };
}
