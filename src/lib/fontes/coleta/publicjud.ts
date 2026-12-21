import * as cheerio from "cheerio";
import { extrairNumeroCNJ } from "@/lib/fontes/esaj";
import { dataHora, extrairDoTexto, type Extraido } from "@/lib/importar/extrair";
import { normalizar } from "@/lib/raiox/texto";
import { baixar } from "./http";
import type { Conector, LoteColetado, Resumo } from "./tipos";
import { absoluta, cidadeUf, completar, definidos } from "./util";

/**
 * Publicjud: portal onde os leiloeiros publicam os editais de leilões judiciais.
 * Cobre dezenas de leiloeiros de SP de uma vez. Cada edital vira um ou mais lotes.
 */
const SITE = "https://www.publicjud.com.br";
const ESTADO_SP = "26";
const TERMOS = ["placa", "chassi", "renavam", "veículo", "automóvel"];

export function lerConsultaPublicjud(html: string): Resumo[] {
  const $ = cheerio.load(html);
  const itens: Resumo[] = [];
  $("table tbody tr").each((_, tr) => {
    const href = $(tr).find('a[href*="/edital/"]').attr("href");
    const id = /\/edital\/(\d+)/.exec(href ?? "")?.[1];
    if (!id) return;
    const tds = $(tr).find("td");
    itens.push({
      idExterno: `pj-${id}`,
      url: `${SITE}/edital/${id}`,
      titulo: tds.eq(1).text().trim(),
      judicial: true,
      ...cidadeUf(tds.eq(2).text()),
    });
  });
  return itens;
}

/** Tabela "rótulo → valor" do topo do edital. */
function ficha($: cheerio.CheerioAPI): Map<string, cheerio.Cheerio<never>> {
  const m = new Map<string, cheerio.Cheerio<never>>();
  $("table.table th").each((_, th) => {
    const td = $(th).next("td");
    const k = normalizar($(th).text()).replace(/:$/, "");
    // A página repete a ficha (versão para impressão); vale a primeira, que tem os anexos.
    if (td.length && !m.has(k)) m.set(k, td as cheerio.Cheerio<never>);
  });
  return m;
}

/** HTML do edital → texto com quebras de parágrafo. */
function textoDoConteudo($: cheerio.CheerioAPI, el: cheerio.Cheerio<never>): string {
  const c = el.clone();
  c.find("br").replaceWith("\n");
  c.find("p, div, li, tr, h1, h2, h3, h4").each((_, e) => {
    $(e).append("\n");
  });
  return c
    .text()
    .split("\n")
    .map((l) => l.replace(/\s+/g, " ").trim())
    .filter(Boolean)
    .join("\n");
}

const RE_VEICULO = /\b(placas?|chassi|renavam)\b/;

/** Divide um edital com vários lotes em pedaços, um por veículo. */
export function separarVeiculos(texto: string): string[] {
  const partes = texto.split(/\n(?=\s*(?:LOTE|ITEM|BEM)\s*(?:N[º°o.]*\s*)?0*\d{1,3}\b)/i);
  const comVeiculo = partes.filter((p) => RE_VEICULO.test(normalizar(p)));
  return comVeiculo.length >= 2 ? comVeiculo : [texto];
}

function tituloVeiculo(e: Extraido, texto: string): string {
  if (e.marca && e.modelo) {
    const ano = e.anoFabricacao && e.anoModelo ? ` ${e.anoFabricacao}/${e.anoModelo}` : e.anoModelo ? ` ${e.anoModelo}` : "";
    const cor = e.cor ? `, ${e.cor}` : "";
    return `${e.marca} ${e.modelo}${ano}${cor}`;
  }
  const desc = /descri[çc][ãa]o do bem:?\s*([^\n]{10,140})/i.exec(texto)?.[1];
  return (desc ?? "Veículo em leilão judicial").replace(/^0?1\s*\(um\)\s*/i, "").slice(0, 120);
}

/**
 * Link do lote no site do leiloeiro, se for de um lote mesmo. Quando o leiloeiro só informa a
 * página inicial do site ("https://www.d1lance.com.br"), fica a página do edital no Publicjud.
 */
export function linkDoLote(link: string | undefined, paginaPublicjud: string): string {
  try {
    const u = new URL(link ?? "");
    if (!/^https?:$/.test(u.protocol)) return paginaPublicjud;
    return u.pathname.replace(/\/+$/, "") || u.search ? u.toString() : paginaPublicjud;
  } catch {
    return paginaPublicjud;
  }
}

/** Lê a página do edital e devolve os veículos (nenhum se o edital não for de veículo). */
export function lerEditalPublicjud(html: string, r: Resumo): LoteColetado[] {
  const $ = cheerio.load(html);
  const f = ficha($);
  const val = (k: string) => f.get(k)?.text().replace(/\s+/g, " ").trim() || undefined;

  const conteudo = f.get("conteudo") ? textoDoConteudo($, f.get("conteudo")!) : "";
  const categorias = normalizar(val("categorias") ?? "");
  const t = normalizar(conteudo);
  const temVeiculo = /automov|veicul|carro/.test(categorias) || (RE_VEICULO.test(t) && /\bveicul/.test(t));
  if (!conteudo || !temVeiculo) return [];

  const linkLeilao = f.get("link leilao")?.find("a").attr("href") ?? val("link leilao");
  const anexo = absoluta(f.get("anexo")?.find('a[href$=".pdf"]').first().attr("href"), SITE);
  const fotos = (f.get("fotos de bem(ns)")?.find("img").map((_, i) => absoluta($(i).attr("src"), SITE)).get() ?? []) as string[];
  const local = cidadeUf(val("cidade/uf"));
  const primeiro = dataHora(val("primeiro leilao"));
  const ultimo = dataHora(val("ultimo leilao"));

  // Leiloeiro de verdade (o Publicjud só publica): pelo domínio do link do leilão.
  let leiloeiro: LoteColetado["leiloeiro"];
  try {
    const u = new URL(linkLeilao ?? "");
    const host = u.hostname.replace(/^www\./, "");
    const nome =
      /(?:[Ll]eiloeir[oa]|LEILOEIR[OA])(?: [Oo]ficial| OFICIAL| [Pp][úu]blic[oa])?,?\s+(?:[Ss][Rr][Aa]?\.?\s*)?([A-ZÁ-Ú][A-ZÁ-Ú.\s]{5,60}?)(?:,|\s+inscrit|\s+matr|\s+-|\s+\(|\s+JUCESP)/.exec(conteudo)?.[1];
    leiloeiro = {
      slug: host,
      nome: nome
        ? nome.trim().toLowerCase().replace(/(^|\s)\S/g, (c) => c.toUpperCase()) + ` (${host})`
        : host,
      site: `${u.protocol}//${u.host}`,
    };
  } catch {
    leiloeiro = undefined;
  }

  const geral = extrairDoTexto(conteudo);
  const pedacos = separarVeiculos(conteudo);
  const varios = pedacos.length > 1;

  /** Para edital de um veículo só: o trecho que descreve o bem e os ônus. */
  const trechoDoBem = (texto: string) => {
    const i = texto.search(/descri[çc][ãa]o d[oa]s? bem|do\(?s?\)? bem\(?n?s?\)?:|\bbem:/i);
    return i >= 0 ? texto.slice(i, i + 2500) : texto.slice(0, 2500);
  };

  return pedacos.map((pedaco, i) => {
    const doPedaco = extrairDoTexto(pedaco);
    const comuns: Extraido = definidos({
      processo: extrairNumeroCNJ(conteudo) ?? undefined,
      vara: val("vara")?.replace(/\.$/, ""),
      cidade: local.cidade,
      uf: local.uf,
      comissaoPct: geral.comissaoPct,
    });
    // Datas: as do texto (encerramento de cada praça) ou as da ficha.
    const datas: Extraido = definidos({
      data1aPraca: geral.data1aPraca ?? (varios ? undefined : primeiro),
      data2aPraca: geral.data2aPraca ?? ultimo,
    });
    const campos = varios
      ? completar({ ...doPedaco, ...comuns }, datas)
      : completar({ ...geral, ...comuns }, datas);
    return {
      idExterno: varios ? `${r.idExterno}-${i + 1}` : r.idExterno,
      url: linkDoLote(linkLeilao, r.url),
      titulo: tituloVeiculo(campos, pedaco),
      descricao: varios ? pedaco : trechoDoBem(pedaco),
      textoEdital: conteudo,
      fotos,
      editalUrl: anexo ?? r.url,
      campos,
      leiloeiro,
    };
  });
}

export const publicjud: Conector = {
  slug: "publicjud",
  nome: "Publicjud (editais de vários leiloeiros)",
  site: SITE,
  async listar() {
    const todos = new Map<string, Resumo>();
    for (const termo of TERMOS) {
      const { html } = await baixar(`${SITE}/consulta`, {
        form: {
          _method: "POST",
          "data[Diario][termo]": termo,
          "data[Diario][processo]": "",
          "data[Diario][estado]": ESTADO_SP,
          "data[Diario][cidade_id]": "",
          "data[Diario][periodo_leilao]": "1",
        },
      });
      for (const i of lerConsultaPublicjud(html)) todos.set(i.idExterno, i);
    }
    return [...todos.values()];
  },
  async detalhar(r) {
    const { html } = await baixar(r.url);
    return lerEditalPublicjud(html, r);
  },
};
