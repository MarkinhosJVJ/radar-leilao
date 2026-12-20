import * as cheerio from "cheerio";
import { extrairNumeroCNJ } from "@/lib/fontes/esaj";
import { dinheiro, extrairDoTexto, type Extraido } from "@/lib/importar/extrair";
import { baixar } from "./http";
import type { Conector, LoteColetado, Resumo } from "./tipos";
import { absoluta, aplicarPraca, aposRotulo, cidadeUf, completar, definidos, linhas } from "./util";

const SITE = "https://www.grupolance.com.br";

/** Lê uma página da listagem /veiculos/carros (Grupo Lance / Lance Judicial). */
export function lerListaGrupoLance(html: string): Resumo[] {
  const $ = cheerio.load(html);
  const itens: Resumo[] = [];
  $("div.card-item[data-key]").each((_, el) => {
    const c = $(el);
    const a = c.find("a.card-title").first();
    const url = absoluta(a.attr("href"), SITE);
    if (!url) return;
    const campos: Extraido = {};
    c.find(".card-date-row").each((_, row) => {
      const datas = $(row).find("ol.card-instance-date li");
      // li: início, encerramento, valor
      aplicarPraca(campos, $(row).find(".card-instance-label").text(), datas.eq(1).text(), datas.eq(2).text());
    });
    const estilo = c.find("a.card-image").attr("style") ?? "";
    const foto = /url\(([^)]+)\)/.exec(estilo)?.[1]?.replace(/["']/g, "");
    itens.push({
      idExterno: c.attr("data-key")!,
      url,
      titulo: (a.attr("title") ?? a.text()).trim(),
      judicial: /^judicial/i.test(c.find(".card-info .text-uppercase").first().text().trim()),
      ...cidadeUf(c.find(".card-locality").attr("title")),
      foto: absoluta(foto?.replace("_thumb", ""), SITE),
      campos,
    });
  });
  return itens;
}

/** Lê a página do lote. */
export function lerDetalheGrupoLance(html: string, r: Resumo): LoteColetado {
  const $ = cheerio.load(html);
  // Tira os "lotes que podem te interessar", que confundem o texto.
  $(".nearby-batches-wrapper").remove();
  const ls = linhas($);
  const titulo = $("h1").first().text().replace(/\s+/g, " ").trim() || r.titulo;

  const h2 = (re: RegExp) => $("h2").filter((_, h) => re.test($(h).text())).first();
  const descricao = h2(/Descri[çc][ãa]o do lote/i).next().text().replace(/\s+\n/g, "\n").trim();
  const local = h2(/Localiza[çc][ãa]o/i).next().text().replace(/\s+/g, " ").trim();

  const praca: Extraido = {};
  $(".product-instance").each((_, inst) => {
    const t = $(inst).text();
    aplicarPraca(praca, /1\s*ª/.test(t) ? "1ª" : "2ª", $(inst).find("strong").first().text(), $(inst).children("div").last().text());
  });

  const avaliacao = dinheiro(
    $(".product-detail")
      .filter((_, d) => /avalia/i.test($(d).text()))
      .find("span")
      .first()
      .text(),
  );
  const fotos = $("a.rsImg")
    .map((_, a) => absoluta($(a).attr("data-rsbigimg") || $(a).attr("href"), SITE))
    .get() as string[];
  const editalUrl = $(".documents a")
    .filter((_, a) => /edital/i.test($(a).text()))
    .map((_, a) => absoluta($(a).attr("href"), SITE))
    .get()[0];

  const doTexto = extrairDoTexto(`${titulo}\n${descricao}`);
  const estruturado: Extraido = definidos({
    processo: extrairNumeroCNJ(aposRotulo(ls, /^Processo$/i) ?? "") ?? undefined,
    vara: [aposRotulo(ls, /^Vara$/i), aposRotulo(ls, /^Comarca$/i)].filter(Boolean).join(" - ") || undefined,
    avaliacao,
    ...cidadeUf(local || `${r.cidade}, ${r.uf}`),
  });
  const campos = completar({ ...doTexto, ...estruturado, ...praca }, r.campos);

  return {
    idExterno: r.idExterno,
    url: r.url,
    titulo,
    descricao,
    fotos: fotos.length ? [...new Set(fotos)] : r.foto ? [r.foto] : [],
    editalUrl,
    localGuarda: local || undefined,
    campos,
  };
}

/** Grupo Lance (o site "Lance Judicial" redireciona para cá). */
export const grupoLance: Conector = {
  slug: "lance-judicial",
  nome: "Grupo Lance / Lance Judicial",
  site: SITE,
  async listar() {
    const todos = new Map<string, Resumo>();
    for (let p = 1; p <= 15; p++) {
      const { html } = await baixar(`${SITE}/veiculos/carros?pagina=${p}`);
      const itens = lerListaGrupoLance(html);
      const antes = todos.size;
      for (const i of itens) todos.set(i.idExterno, i);
      if (!itens.length || todos.size === antes) break;
    }
    return [...todos.values()];
  },
  async detalhar(r) {
    const { html } = await baixar(r.url);
    return [lerDetalheGrupoLance(html, r)];
  },
};
