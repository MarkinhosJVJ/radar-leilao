import * as cheerio from "cheerio";
import { extrairNumeroCNJ } from "@/lib/fontes/esaj";
import { extrairDoTexto, type Extraido } from "@/lib/importar/extrair";
import { baixar } from "./http";
import type { Conector, LoteColetado, Resumo } from "./tipos";
import { absoluta, aplicarPraca, aposRotulo, cidadeUf, completar, definidos, linhas, trechoEntre } from "./util";

const SITE = "https://www.portalzuk.com.br";

export function lerListaZuk(html: string): Resumo[] {
  const $ = cheerio.load(html);
  const itens: Resumo[] = [];
  $(".card-property").each((_, el) => {
    const c = $(el);
    const a = c.find('a[href*="/veiculo/"]').first();
    const url = absoluta(a.attr("href"), SITE);
    if (!url) return;
    const titulo = c.find(".card-property-address span[title]").first().attr("title")?.trim() || a.attr("title") || "";
    const campos: Extraido = {};
    c.find("li.card-property-price").each((_, li) => {
      const rotulo = $(li).find(".card-property-price-label").text();
      if (!rotulo.trim()) return;
      const valor = $(li).find(".card-property-price-value").clone().children().remove().end().text();
      aplicarPraca(campos, rotulo, $(li).find(".card-property-price-data").text(), valor);
    });
    const spans = c.find(".card-property-address span");
    const foto = c.find("img").first().attr("src");
    itens.push({
      idExterno: /\/veiculo\/([\w-]+)/.exec(url)?.[1] ?? url,
      url,
      titulo,
      judicial: /tribunal|judici|justi[çc]a|\bTRT\b|\bTRF\b/i.test(a.attr("title") ?? ""),
      ...cidadeUf(spans.eq(1).text()),
      foto: foto && !/ImgNaoDisp/i.test(foto) ? foto : undefined,
      campos,
    });
  });
  return itens;
}

export function lerDetalheZuk(html: string, r: Resumo): LoteColetado {
  const $ = cheerio.load(html);
  const ls = linhas($);
  const bloco = trechoEntre(ls, /^Descri[çc][ãa]o do bem$/i, /^Leia atentamente o Edital|^Ficou com alguma d[úu]vida/i);
  // Some com o "histórico de alterações", que repete o texto.
  const descricao = bloco.join("\n");
  const visitacao = aposRotulo(ls, /^Visita[çc][ãa]o$/i);

  const fotos = $("img")
    .map((_, img) => $(img).attr("data-src") || $(img).attr("src"))
    .get()
    .filter((u) => /imagens\.portalzuk\.com\.br\/(detalhe|lote|fotos)/i.test(u) && !/ImgNaoDisp/i.test(u));
  const pdfs = $('a[href$=".pdf"], a[href*=".pdf?"]');
  const editalUrl =
    pdfs
      .filter((_, a) => /edital/i.test($(a).text()))
      .map((_, a) => absoluta($(a).attr("href"), SITE))
      .get()[0] ?? absoluta(pdfs.first().attr("href"), SITE);

  // "1º Leilão / 07/12/26 às 16h00 / R$ / 55.397,53" (a listagem esconde a praça que já passou).
  const praca: Extraido = {};
  const iLance = ls.findIndex((l) => /^Lance m[íi]nimo:?$/i.test(l));
  if (iLance >= 0) {
    const janela = ls.slice(iLance, iLance + 14);
    for (const n of ["1", "2"]) {
      const k = janela.findIndex((l) => new RegExp(`^${n}\\s*[ºª°o]\\s*Leil[ãa]o$`, "i").test(l));
      if (k < 0) continue;
      const prox = janela.slice(k + 1, k + 6);
      const data = prox.find((l) => /\d{2}\/\d{2}\/\d{2}/.test(l));
      const valor = prox.find((l) => /^(R\$\s*)?\d{1,3}(\.\d{3})*,\d{2}$/.test(l));
      aplicarPraca(praca, `${n}ª`, data, valor);
    }
  }

  const doTexto = extrairDoTexto(`${r.titulo}\n${descricao}`);
  const campos = completar(
    {
      ...doTexto,
      ...definidos({
        processo: extrairNumeroCNJ(descricao) ?? undefined,
        cidade: r.cidade,
        uf: r.uf,
        // A listagem é a fonte mais limpa das praças.
        ...r.campos,
      }),
    },
    praca,
    // No judicial do TJSP, o lance da 1ª praça é o valor da avaliação.
    (r.campos?.lanceMinimo1a ?? praca.lanceMinimo1a) ? { avaliacao: r.campos?.lanceMinimo1a ?? praca.lanceMinimo1a } : undefined,
  );
  return {
    idExterno: r.idExterno,
    url: r.url,
    titulo: r.titulo.replace(/\.$/, ""),
    descricao,
    fotos: fotos.length ? [...new Set(fotos)] : r.foto ? [r.foto] : [],
    editalUrl,
    localGuarda: visitacao,
    campos,
  };
}

export const zuk: Conector = {
  slug: "zuk",
  nome: "Portal Zuk",
  site: SITE,
  async listar() {
    const { html } = await baixar(`${SITE}/leilao-de-veiculos`);
    return lerListaZuk(html);
  },
  async detalhar(r) {
    const { html } = await baixar(r.url);
    return [lerDetalheZuk(html, r)];
  },
};
