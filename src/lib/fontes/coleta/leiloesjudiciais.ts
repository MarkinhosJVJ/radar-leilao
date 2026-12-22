import * as cheerio from "cheerio";
import { extrairNumeroCNJ } from "@/lib/fontes/esaj";
import { extrairDoTexto, type Extraido } from "@/lib/importar/extrair";
import { baixar } from "./http";
import type { Conector, LoteColetado, Resumo } from "./tipos";
import { completar, definidos, linhas } from "./util";

/**
 * Portal Leilões Judiciais (leiloesjudiciais.com.br): rede de dezenas de leiloeiros (Akimoto, Rigolon,
 * Verde Amarelo, Gilson, Galvani...). A API pública lista os carros por estado com lance de 1ª e 2ª praça,
 * descrição (onde vem o processo) e anexos (edital). A página do lote traz as datas das duas praças.
 */

const SITE = "https://www.leiloesjudiciais.com.br";
const API = "https://api.leiloesjudiciais.com.br/core/api/get-lotes";
const POR_PAGINA = 100;

export type ItemLJ = {
  lote_id: number;
  leilao_id: number;
  nm_titulo_lote: string;
  nm_titulo_leilao?: string;
  nm_descricao?: string;
  dt_fechamento?: string | null;
  vl_lanceinicial?: string | null;
  vl_lanceinicialsegundoleilao?: string | null;
  nm_cidade?: string;
  nm_estado?: string;
  nm_url_leiloeiro?: string;
  nm_leiloeiro?: string;
  fotos?: { nm_path_incompleto?: string; nm_path?: string }[];
  anexos?: { nm?: string; nm_path_completo?: string }[];
};

/** Leilões que não são judiciais (Detran, bancos, venda direta...). */
const NAO_JUDICIAL = /detran|extrajudicial|aliena[çc][ãa]o fiduci|venda direta|banco|financeira|seguradora|cons[óo]rcio|recupera[çc][ãa]o de (ativos|ve[íi]culos)|frota|prefeitura|receita federal/i;
/** Sinais de leilão judicial no nome do leilão ou na descrição do lote. */
const JUDICIAL = /judicial|\bvara\b|justi[çc]a|ju[íi]zo|juizado|comarca|\bforo\b|\btrt\b|\btrf\b|\btj[a-z]{2}\b|fal[êe]ncia|execu[çc][ãa]o|\bproc(esso|\.)\b/i;

function semHtml(s: string | undefined): string {
  return cheerio
    .load(`<div>${(s ?? "").replace(/<br\s*\/?>|<\/p>/gi, "\n")}</div>`)("div")
    .text()
    .replace(/[ \t\u00a0]+/g, " ")
    .replace(/\n\s*/g, "\n")
    .trim();
}

const num = (s: string | null | undefined) => (s && Number(s) > 0 ? Number(s) : undefined);

/** "2027-02-05 13:00:00-03" → Date */
function dataApi(s: string | null | undefined): Date | undefined {
  const m = /^(\d{4}-\d{2}-\d{2})[ T](\d{2}:\d{2})/.exec(s ?? "");
  return m ? new Date(`${m[1]}T${m[2]}:00-03:00`) : undefined;
}

/** "05/02/2027 13:00" → Date */
function dataBr(s: string | undefined): Date | undefined {
  const m = /(\d{2})\/(\d{2})\/(\d{4})\s+(\d{2}):(\d{2})/.exec(s ?? "");
  return m ? new Date(`${m[3]}-${m[2]}-${m[1]}T${m[4]}:${m[5]}:00-03:00`) : undefined;
}

/** Item da API → lote (ou nada, se não for judicial). */
export function lerItemLJ(i: ItemLJ): LoteColetado | undefined {
  const leilao = i.nm_titulo_leilao ?? "";
  const descricao = semHtml(i.nm_descricao);
  const processo = extrairNumeroCNJ(`${descricao}\n${leilao}`) ?? undefined;
  if (NAO_JUDICIAL.test(leilao) && !processo) return undefined;
  if (!processo && !JUDICIAL.test(`${leilao}\n${descricao}`)) return undefined;

  const titulo = i.nm_titulo_lote.replace(/\s+-\s+[^-]{2,40}\/[A-Z]{2}\s*$/, "").trim();
  const l1 = num(i.vl_lanceinicial);
  const l2 = num(i.vl_lanceinicialsegundoleilao);
  const pracas: Extraido =
    l2 !== undefined && l1 !== undefined && l2 < l1
      ? { lanceMinimo1a: l1, avaliacao: l1, lanceMinimo2a: l2 }
      : { lanceMinimo2a: l2 ?? l1, data2aPraca: dataApi(i.dt_fechamento) };
  const vara = /vara|ju[íi]zo|juizado|comarca|trt|trf/i.test(leilao) ? leilao.slice(0, 160) : undefined;
  const campos = completar(
    definidos({ cidade: i.nm_cidade, uf: i.nm_estado?.toUpperCase(), processo, vara }),
    definidos(pracas),
    extrairDoTexto(`${titulo}\n${descricao}`),
  );
  const host = (i.nm_url_leiloeiro ?? "").replace(/^https?:\/\//, "").replace(/^www\./, "").replace(/\/.*$/, "");
  const edital = (i.anexos ?? []).find((a) => /edital/i.test(a.nm ?? "")) ?? (i.anexos ?? [])[0];
  return {
    idExterno: `lj-${i.lote_id}`,
    url: `${SITE}/lote/${i.leilao_id}/${i.lote_id}`,
    titulo,
    descricao,
    fotos: (i.fotos ?? []).filter((f) => f.nm_path_incompleto && f.nm_path).map((f) => `${f.nm_path_incompleto}640x480/${f.nm_path}`),
    editalUrl: edital?.nm_path_completo,
    campos,
    leiloeiro: host
      ? { slug: host, nome: i.nm_leiloeiro ? `${i.nm_leiloeiro} (${host})` : host, site: `https://www.${host}` }
      : undefined,
  };
}

/** Página do lote: datas de encerramento da 1ª e da 2ª praça ("1º Encerramento 05/02/2027 13:00"). */
export function datasDoLoteLJ(html: string): Extraido {
  const ls = linhas(cheerio.load(html), "body");
  const c: Extraido = {};
  for (let k = 0; k < ls.length; k++) {
    const m = /^([12])º$/.exec(ls[k].trim());
    if (!m || !/encerramento/i.test(ls[k + 1] ?? "")) continue;
    const d = ls.slice(k + 1, k + 5).map(dataBr).find(Boolean);
    if (!d) continue;
    if (m[1] === "1") c.data1aPraca ??= d;
    else c.data2aPraca ??= d;
  }
  return c;
}

export const leiloesJudiciais: Conector & { _cache: Map<string, LoteColetado> } = {
  slug: "leiloes-judiciais",
  nome: "Leilões Judiciais (vários leiloeiros)",
  site: SITE,
  _cache: new Map(),
  async listar() {
    this._cache.clear();
    const itens: Resumo[] = [];
    for (let pg = 1; pg <= 40; pg++) {
      const q = new URLSearchParams({
        pg: String(pg), qtd_por_pagina: String(POR_PAGINA), tipo: "1", estado: "SP", cidade: "0", valor_min: "0", valor_max: "0",
        palavra_chave: "", leilao_id: "0", lote_id: "0", ordenacao: "max", ehvitrinesaladisputa: "false", faixa_desconto: "0",
        com_foto: "0", categoria: "4", categorias: "4",
      });
      const { html } = await baixar(`${API}?${q}`, { form: {}, accept: "application/json" });
      const j = JSON.parse(html) as { items?: ItemLJ[]; totalPages?: number };
      for (const i of j.items ?? []) {
        const l = lerItemLJ(i);
        if (!l) continue;
        this._cache.set(l.idExterno, l);
        itens.push({ idExterno: l.idExterno, url: l.url, titulo: l.titulo, judicial: true, cidade: l.campos.cidade, uf: l.campos.uf, foto: l.fotos[0], campos: l.campos });
      }
      if (!j.items?.length || pg >= (j.totalPages ?? pg)) break;
    }
    return itens;
  },
  async detalhar(r) {
    const l = this._cache.get(r.idExterno);
    if (!l) return [];
    try {
      const { html } = await baixar(r.url);
      const d = datasDoLoteLJ(html);
      // Com as duas datas, a 1ª praça usa o lance inicial; sem 2ª data, o lance único fica como 2ª.
      l.campos = completar(definidos({ data1aPraca: l.campos.lanceMinimo1a ? d.data1aPraca : undefined, data2aPraca: d.data2aPraca ?? (l.campos.lanceMinimo1a ? undefined : d.data1aPraca) }), l.campos);
    } catch {
      // Sem a página: fica com o que a API deu.
    }
    return [l];
  },
};
