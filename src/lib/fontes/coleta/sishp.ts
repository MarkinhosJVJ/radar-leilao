import * as cheerio from "cheerio";
import { extrairNumeroCNJ } from "@/lib/fontes/esaj";
import { dinheiro, extrairDoTexto, type Extraido } from "@/lib/importar/extrair";
import { baixar } from "./http";
import type { Conector, LoteColetado, Resumo } from "./tipos";
import { absoluta, aposRotulo, cidadeUf, completar, definidos, linhas, trechoEntre } from "./util";

/**
 * Plataforma "sishp" (Lance Total, Lance no Leilão, Granado, Extrajust, W Leilões): páginas PHP
 * server-rendered. A home lista os leilões (leilao.php?idLeilao=N); a página do leilão diz se é
 * judicial, as datas das praças e os lotes; a do lote (lote.php?idLote=N) traz processo e vara.
 */

const MESES: Record<string, string> = {
  jan: "01", fev: "02", mar: "03", abr: "04", mai: "05", jun: "06", jul: "07", ago: "08", set: "09", out: "10", nov: "11", dez: "12",
};

/** "08/Dez/2026, 16h00" ou "12/01/2027 a partir das 16:00:00" → Date (horário de Brasília). */
export function dataSishp(s: string | undefined): Date | undefined {
  const m = /(\d{1,2})\/([A-Za-zç]{3}|\d{2})\/(\d{4})\D+?(\d{1,2})[h:](\d{2})?/i.exec(s ?? "");
  if (!m) return undefined;
  const mes = /^\d+$/.test(m[2]) ? m[2] : MESES[m[2].toLowerCase()];
  if (!mes) return undefined;
  return new Date(`${m[3]}-${mes}-${m[1].padStart(2, "0")}T${m[4].padStart(2, "0")}:${m[5] ?? "00"}:00-03:00`);
}

/** Datas de encerramento das praças no cabeçalho do leilão/lote. */
function pracasDoCabecalho(ls: string[]): Extraido {
  const c: Extraido = {};
  for (let k = 0; k < ls.length; k++) {
    const m = /^([12])ª Praça:?$/i.exec(ls[k]) ?? /^([12])ª Praça:/i.exec(ls[k]);
    if (!m) continue;
    const enc = ls.slice(k, k + 6).find((l) => /^Encerramento/i.test(l));
    const idx = enc ? ls.indexOf(enc, k) : -1;
    const d = dataSishp(enc && /\d{4}/.test(enc) ? enc : ls[idx + 1]);
    if (!d) continue;
    if (m[1] === "1") c.data1aPraca ??= d;
    else c.data2aPraca ??= d;
  }
  return c;
}

/** Página do leilão → é judicial? e os lotes (id, título, valores). */
export function lerLeilaoSishp(html: string, base: string): { judicial: boolean; vara?: string; lotes: Resumo[] } {
  const $ = cheerio.load(html);
  const ls = linhas($);
  const tipo = aposRotulo(ls, /^Tipo:?$/i) ?? "";
  const judicial = /judicial/i.test(tipo) && !/extra/i.test(tipo);
  const vara = $("h1").first().text().replace(/\s+/g, " ").trim() || undefined;
  const pracas = pracasDoCabecalho(ls);
  const lotes: Resumo[] = [];
  $(".lotePadrao").each((_, el) => {
    const b = $(el);
    const id = /idLote=(\d+)/.exec(b.find("[onClick*=idLote]").attr("onclick") ?? b.html() ?? "")?.[1];
    if (!id) return;
    const valor = (rot: RegExp) => {
      const t = b.find(".lotePadraoValor").filter((_, v) => rot.test($(v).text())).first().find("span").text();
      return dinheiro(t) ?? undefined;
    };
    const desc = b.find(".lote-descricao p").first().text().replace(/\s+/g, " ").trim();
    const categoria = b.find(".lote-descricao").first().text().replace(/\s+/g, " ").replace(/^CATEGORIA:\s*/i, "").trim();
    const fotos = b
      .find(".carousel-item img")
      .map((_, i) => absoluta($(i).attr("src"), base))
      .get()
      .filter((u): u is string => !!u && !/semImagem/i.test(u));
    const inicial = valor(/Inicial/i);
    const segunda = valor(/2ª Praça/i);
    const campos = completar(
      definidos({ avaliacao: valor(/Avalia/i), lanceMinimo1a: segunda !== undefined ? inicial : undefined, lanceMinimo2a: segunda ?? inicial }),
      segunda !== undefined ? pracas : { data2aPraca: pracas.data2aPraca ?? pracas.data1aPraca },
    );
    // Só veículos: a categoria diz, ou o lote de vários bens declara "Tipo do Bem: Veículo".
    const tipoBem = /tipo( do bem)?:\s*(\S+)/i.exec(desc)?.[2] ?? "";
    const ehVeiculo = /ve[íi]culo|autom[óo]v|carro/i.test(tipoBem || categoria) || (!tipoBem && /^\W*(descri[çc][ãa]o do bem:\s*)?(bem\(ns\):\s*)?(um\s+)?ve[íi]culo/i.test(desc));
    if (!ehVeiculo) return;
    lotes.push({
      idExterno: id,
      url: new URL(`lote.php?idLote=${id}`, base).toString(),
      titulo: `${categoria} ${desc}`.trim(),
      judicial,
      foto: fotos[0],
      campos,
    });
  });
  return { judicial, vara, lotes };
}

/** Título curto a partir da descrição ("Veículo: Marca/modelo: Citroen/C3 GLX, SONORA 1.4..." → "Citroen/C3 GLX SONORA 1.4..."). */
function tituloSishp(desc: string): string {
  const d = /Descri[çc][ãa]o:\s*(.+)/i.exec(desc)?.[1] ?? desc;
  const t = d
    .replace(/^(lote:?\s*[\d.]+\s*)?/i, "")
    .replace(/^(DESCRI[ÇC][ÃA]O DO BEM|Bem\(ns\)):?\s*/i, "")
    .replace(/^(um|uma|01|1)\s*(\(um\)\s*)?/i, "")
    .replace(/^(um\s+)?ve[íi]culo:?\s*/i, "")
    .replace(/^marca\s*\/\s*modelo:?\s*/i, "")
    .split(/,\s*(cor|ano|placa|renavam|chassi)\b|\.\s+(?=[A-ZÀ-Ú][a-zà-ú])/i)[0];
  return t.replace(/\s+/g, " ").replace(/,\s*$/, "").trim().slice(0, 120);
}

/** Página do lote → lote completo. */
export function lerLoteSishp(html: string, r: Resumo, base: string): LoteColetado {
  const $ = cheerio.load(html);
  const ls = linhas($);
  const desc = trechoEntre(ls, /^Descrição do lote$/i, /^Dados do processo$/i).join("\n");
  const processoTxt = aposRotulo(ls, /^Processo:?$/i);
  const vara = aposRotulo(ls, /^Vara:?$/i);
  const local = aposRotulo(ls, /^LOCAL DO BEM:?$/i) ?? aposRotulo(ls, /^Localização do bem$/i);
  const lugar = cidadeUf(local?.split(/[-,]\s*(?=[^-,]*\/[A-Z]{2}\b)/).pop());
  const fotos = $("img")
    .map((_, i) => absoluta($(i).attr("src"), base))
    .get()
    .filter((u): u is string => !!u && /\/fotos\//.test(u) && !/snapshot|semImagem/i.test(u));
  const campos = completar(
    definidos({
      processo: extrairNumeroCNJ(processoTxt) ?? extrairNumeroCNJ(desc) ?? undefined,
      vara: vara ?? undefined,
      cidade: lugar.cidade,
      uf: lugar.uf,
      avaliacao: dinheiro(aposRotulo(ls, /^Avaliação:?$/i)) ?? undefined,
    }),
    r.campos,
    pracasDoCabecalho(ls),
    extrairDoTexto(desc),
  );
  return {
    idExterno: r.idExterno,
    url: r.url,
    titulo: tituloSishp(desc || r.titulo) || r.titulo,
    descricao: desc,
    fotos: fotos.length ? [...new Set(fotos)] : r.foto ? [r.foto] : [],
    localGuarda: local,
    campos,
  };
}

export function conectorSishp(slug: string, nome: string, site: string): Conector {
  return {
    slug,
    nome,
    site,
    async listar() {
      const { html, url } = await baixar(`${site}/`);
      const ids = [...new Set([...html.matchAll(/leilao\.php\?idLeilao=(\d+)/g)].map((m) => m[1]))];
      const itens: Resumo[] = [];
      for (const id of ids.slice(0, 60)) {
        try {
          const p = await baixar(new URL(`leilao.php?idLeilao=${id}`, url).toString());
          const l = lerLeilaoSishp(p.html, p.url);
          if (!l.judicial) continue;
          for (const r of l.lotes) {
            const { cidade, uf } = cidadeUf(r.titulo.match(/[A-Za-zÀ-ú' .-]+\/[A-Z]{2}\b/)?.[0]);
            itens.push({ ...r, idExterno: `${slug}-${r.idExterno}`, cidade, uf: uf ?? "SP", campos: completar(r.campos ?? {}, definidos({ vara: l.vara })) });
          }
        } catch {
          // Um leilão que não abre não derruba os outros.
        }
      }
      return itens;
    },
    async detalhar(r) {
      const { html, url } = await baixar(r.url);
      return [lerLoteSishp(html, r, url)];
    },
  };
}

const SITES_SISHP: [dominio: string, nome: string][] = [
  ["lancetotal.com.br", "Lance Total"],
  ["lancenoleilao.com.br", "Lance no Leilão"],
  ["granadoleiloes.com.br", "Granado Leilões"],
  ["extrajustleiloes.com.br", "Extrajust Leilões"],
  ["wleiloes.com.br", "W Leilões"],
];

export const SISHP = SITES_SISHP.map(([d, n]) => conectorSishp(d, n, `https://www.${d}`));
