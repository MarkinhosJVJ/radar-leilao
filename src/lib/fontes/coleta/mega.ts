import * as cheerio from "cheerio";
import { extrairNumeroCNJ } from "@/lib/fontes/esaj";
import { dinheiro, extrairDoTexto, type Extraido } from "@/lib/importar/extrair";
import { baixar } from "./http";
import type { Conector, LoteColetado, Resumo } from "./tipos";
import { absoluta, aplicarPraca, aposRotulo, cidadeUf, completar, definidos, linhas } from "./util";

const SITE = "https://www.megaleiloes.com.br";

/** Lê uma página da listagem /veiculos/carros. */
export function lerListaMega(html: string): { itens: Resumo[]; paginas: number } {
  const $ = cheerio.load(html);
  const itens: Resumo[] = [];
  $("div[data-key] .card").each((_, el) => {
    const c = $(el);
    const a = c.find("a.card-title").first();
    const url = absoluta(a.attr("href"), SITE)?.split("?")[0];
    if (!url) return;
    const campos: Extraido = {};
    c.find(".card-instance-info .instance").each((_, inst) => {
      const span = $(inst).find("span").first().text();
      const rotulo = span.split(":")[0];
      aplicarPraca(campos, rotulo, span, $(inst).find(".card-instance-value").text());
    });
    const local = cidadeUf(c.find(".card-locality").attr("title") ?? c.find(".card-locality").text());
    itens.push({
      idExterno: c.find(".card-number").text().trim() || url,
      url,
      titulo: a.text().trim(),
      judicial: /judicial/i.test(c.find(".card-instance-title a").first().text()),
      ...local,
      foto: c.find(".card-image").attr("data-bg")?.replace(/_\d+x\d+(\.\w+)$/, "_670x380$1"),
      campos,
    });
  });
  const m = /P[aá]gina\s*<b>\d+<\/b>\s*de\s*<b>(\d+)<\/b>/i.exec(html);
  return { itens, paginas: m ? Number(m[1]) : 1 };
}

/** Lê a página do lote. */
export function lerDetalheMega(html: string, r: Resumo): LoteColetado {
  const $ = cheerio.load(html);
  const ls = linhas($);
  const titulo = $("title").text().replace(/\s*\|\s*Mega Leil.*$/i, "").trim() || r.titulo;

  const desc = linhas($, "#tab-description .content");
  // Corta o texto padrão do site que vem depois da descrição.
  const fimDesc = desc.findIndex((l) => /^Pelo presente e na melhor forma|^DA IMPOSSIBILIDADE DE ARREPENDIMENTO/i.test(l));
  const descricao = (fimDesc > 0 ? desc.slice(0, fimDesc) : desc).join("\n");

  const praca: Extraido = {};
  $(".summary-info .instance, .instance").each((_, inst) => {
    const spans = $(inst).find("span");
    const rotulo = spans.first().text();
    const data = spans
      .map((_, s) => $(s).text())
      .get()
      .find((t) => /\d{2}\/\d{2}\/\d{4}/.test(t) && !/in[ií]cio/i.test(t));
    aplicarPraca(praca, rotulo.includes(":") ? rotulo.split(":")[0] : "única", data, $(inst).find(".card-instance-value").text());
  });

  const local = aposRotulo(ls, /^Localiza[çc][ãa]o$/i);
  const fotos = $(".owl-carousel img")
    .map((_, img) => absoluta($(img).attr("data-mfp-src") || $(img).attr("src"), SITE))
    .get()
    .filter(Boolean) as string[];
  const editalUrl = $("a.btn-download")
    .filter((_, a) => /edital/i.test($(a).text()))
    .map((_, a) => absoluta($(a).attr("href"), SITE))
    .get()[0];

  const doTexto = extrairDoTexto(`${titulo}\n${descricao}`);
  const estruturado: Extraido = definidos({
    processo: extrairNumeroCNJ(aposRotulo(ls, /^Processo$/i) ?? "") ?? undefined,
    vara: aposRotulo(ls, /^Vara$/i),
    avaliacao: dinheiro(aposRotulo(ls, /^Valor de Avalia/i)),
    cidade: r.cidade,
    uf: r.uf,
  });
  // Listagem > página (datas/valores das praças); estrutura > texto livre.
  const campos = completar({ ...doTexto, ...estruturado, ...definidos(r.campos ?? {}) }, praca);
  if (!r.uf) Object.assign(campos, definidos(cidadeUf(local)));

  return {
    idExterno: r.idExterno,
    url: r.url,
    titulo,
    descricao,
    fotos: fotos.length ? [...new Set(fotos)] : r.foto ? [r.foto] : [],
    editalUrl,
    localGuarda: local,
    campos,
  };
}

export const mega: Conector = {
  slug: "mega",
  nome: "Mega Leilões",
  site: SITE,
  async listar() {
    const todos = new Map<string, Resumo>();
    for (let p = 1; p <= 20; p++) {
      const { html } = await baixar(`${SITE}/veiculos/carros?pagina=${p}`);
      const { itens, paginas } = lerListaMega(html);
      for (const i of itens) todos.set(i.idExterno, i);
      if (p >= paginas || !itens.length) break;
    }
    return [...todos.values()];
  },
  async detalhar(r) {
    const { html } = await baixar(r.url);
    return [lerDetalheMega(html, r)];
  },
};
