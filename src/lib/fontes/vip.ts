import * as cheerio from "cheerio";
import { extrairNumeroCNJ } from "@/lib/fontes/esaj";
import { dinheiro, extrairDoTexto, type Extraido } from "@/lib/importar/extrair";
import type { LoteColetado } from "./coleta/tipos";
import { aplicarPraca, cidadeUf, completar, definidos, linhas } from "./coleta/util";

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

  // Praças: "1º Leilão / 07/01/2027 14:45 / R$ 54.193,00", "2º Leilão / ..." ou, no leilão único, "Data / ... / R$ ...".
  const praca: Extraido = {};
  ls.forEach((l, i) => {
    const qual = /^([12])\s*[ºª°o]\s*Leil[ãa]o$/i.exec(l)?.[1] ?? (/^Data$/i.test(l) ? "unica" : undefined);
    if (!qual || !/^\d{2}\/\d{2}\/\d{4}/.test(ls[i + 1] ?? "") || !/^R\$/.test(ls[i + 2] ?? "")) return;
    aplicarPraca(praca, qual === "1" ? "1ª" : qual === "2" ? "2ª" : "única", ls[i + 1], ls[i + 2]);
  });
  // "Avaliação" aparece mais de uma vez (uma delas seguida do incremento, ex.: R$ 200): vale a maior.
  const avaliacoes = ls
    .map((l, i) => (/^Avalia[çc][ãa]o:?$/i.test(l) && /^R\$/.test(ls[i + 1] ?? "") ? dinheiro(ls[i + 1]) : undefined))
    .filter((v): v is number => v !== undefined);
  const avaliacao = avaliacoes.length ? Math.max(...avaliacoes) : undefined;

  const e = completar(praca, definidos({ avaliacao }), extrairDoTexto(`${cabecalho}\n${texto}`));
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
