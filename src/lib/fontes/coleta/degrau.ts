import * as cheerio from "cheerio";
import { extrairNumeroCNJ } from "@/lib/fontes/esaj";
import { extrairDoTexto, MARCAS, type Extraido } from "@/lib/importar/extrair";
import { normalizar } from "@/lib/raiox/texto";
import { baixar } from "./http";
import type { Conector, LoteColetado, Resumo } from "./tipos";
import { absoluta, cidadeUf, completar, definidos, linhas } from "./util";

/**
 * Plataforma "Sua Plataforma de Leilão" (Degrau Publicidade), usada por vários leiloeiros de SP.
 * Todo site dela publica /sitemap.xml com nome, cidade, foto e as praças (datas e valores) de cada lote.
 * A página do lote diz se é judicial (número do processo, vara) e traz a descrição e o edital.
 */

const UF_POR_NOME: Record<string, string> = {
  "sao paulo": "SP", "rio de janeiro": "RJ", "minas gerais": "MG", parana: "PR", "santa catarina": "SC",
  "rio grande do sul": "RS", "mato grosso do sul": "MS", "mato grosso": "MT", goias: "GO", "distrito federal": "DF",
  bahia: "BA", sergipe: "SE", alagoas: "AL", pernambuco: "PE", paraiba: "PB", "rio grande do norte": "RN",
  ceara: "CE", piaui: "PI", maranhao: "MA", para: "PA", amapa: "AP", amazonas: "AM", roraima: "RR",
  acre: "AC", rondonia: "RO", tocantins: "TO", "espirito santo": "ES",
};

/** Palavras que indicam veículo no nome do lote (a plataforma mistura imóveis, máquinas e bens diversos). */
const RE_VEICULO = new RegExp(
  String.raw`\b(veiculos?|automove(l|is)|carros?|camioneta|caminhonete|pick-?up|utilitario|sedan|hatch|placa|${MARCAS.map((m) =>
    normalizar(m).replace(/[-\s]/g, "[-\\s]?"),
  ).join("|")}|vw|gm)\b`,
);

export function pareceVeiculo(titulo: string): boolean {
  return RE_VEICULO.test(normalizar(titulo));
}

/** "2027-02-04T15:30:00" (hora de Brasília, sem fuso) → Date. */
function dataIso(s: string | undefined): Date | undefined {
  if (!s || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(s) || s.startsWith("1900")) return undefined;
  const d = new Date(`${s.slice(0, 19)}-03:00`);
  return Number.isNaN(d.getTime()) ? undefined : d;
}

/** "2543800 BRL" (centavos) → 25438; "2299990,00 BRL" (já em reais) → 2299990 */
function centavos(s: string | undefined): number | undefined {
  const m = /^\s*(\d+)(?:,(\d{1,2}))?/.exec(s ?? "");
  if (!m) return undefined;
  return m[2] !== undefined ? Number(`${m[1]}.${m[2]}`) : Number(m[1]) / 100;
}

/** "/lote/leilao-de-veiculo-ford-verona/2911/" → "leilao de veiculo ford verona" */
function nomeDoEndereco(url: string): string {
  return (/\/lote\/([^/]+)\//.exec(url)?.[1] ?? "").replace(/-/g, " ");
}

/** sitemap.xml de um site Degrau → lotes com cara de veículo. */
export function lerSitemapDegrau(xml: string, site: string): Resumo[] {
  const $ = cheerio.load(xml, { xml: true });
  const itens: Resumo[] = [];
  $("listing").each((_, el) => {
    const l = $(el);
    const nome = l.children("name").text().trim();
    const url = absoluta(l.children("url").text().trim(), site);
    const id = l.children("home_listing_id").text().trim();
    // Leilões de teste da plataforma ficam no sitemap, mas a página não existe.
    if (!url || !id || /\/lote\/teste[-/]/i.test(url)) return;
    // Alguns sites põem só o tipo ("JUDICIAL") no nome; aí o bem está no endereço da página.
    const soTipo = /^(extra)?judicial$/i.test(nome);
    if (/^extrajudicial$/i.test(nome)) return;
    const titulo = soTipo || !nome ? nomeDoEndereco(url) : nome;
    if (!pareceVeiculo(`${titulo} ${nomeDoEndereco(url)}`)) return;

    const cidade = l.find('component[name="city"]').text().trim() || undefined;
    const estado = normalizar(l.find('component[name="region"]').text().trim());
    const uf = UF_POR_NOME[estado] ?? (estado.length === 2 ? estado.toUpperCase() : undefined);

    // Uma configuração por praça, em ordem; o "rate" é o lance mínimo em centavos.
    const pracas = l
      .children("available_dates_price_config")
      .map((_, p) => ({ fim: dataIso($(p).children("end_date").text().trim()), valor: centavos($(p).children("rate").text()) }))
      .get();
    // Venda direta / repasse: sem data de encerramento (1900-01-01). Não é leilão judicial.
    if (!pracas.some((p) => p.fim)) return;
    const campos: Extraido = {};
    if (pracas.length >= 2) {
      campos.data1aPraca = pracas[0].fim;
      campos.lanceMinimo1a = pracas[0].valor;
      campos.avaliacao = pracas[0].valor;
    }
    const ultima = pracas.at(-1);
    if (ultima) {
      campos.data2aPraca = ultima.fim;
      campos.lanceMinimo2a = ultima.valor;
    }

    itens.push({
      idExterno: `${new URL(site).host.replace(/^www\./, "").split(".")[0]}-${id}`,
      url,
      titulo,
      // A listagem não diz; a página do lote confirma (sem processo judicial, o lote é descartado).
      judicial: true,
      cidade,
      uf,
      foto: l.find("image url").first().text().trim() || undefined,
      campos: definidos(campos),
    });
  });
  return itens;
}

/**
 * Nome limpo do veículo: "LOTE 1 - VEÍCULO FIAT/FIORINO 2006" → "FIAT/FIORINO 2006";
 * "Em Guarulhos/SP – Chevrolet Celta 2013 – Até 50% de Desconto" → "Chevrolet Celta 2013".
 * Se o site só deu o tipo do leilão, monta pela marca/modelo/ano da descrição.
 */
export function tituloDegrau(nome: string, e: Extraido, descricao: string): string {
  const pelaFicha = () => {
    if (!e.marca || !e.modelo) return undefined;
    const ano = e.anoFabricacao && e.anoModelo ? ` ${e.anoFabricacao}/${e.anoModelo}` : e.anoModelo ? ` ${e.anoModelo}` : "";
    return `${e.marca} ${e.modelo}${ano}`;
  };
  const doEndereco = /^leilao de veiculos?\b/i.test(nome);
  if (doEndereco) return pelaFicha() ?? (descricao.split("\n")[0] ?? nome).slice(0, 120);
  const limpo = nome
    .replace(/^LOTE\s*\d+\s*[-–:]\s*/i, "")
    .replace(/^(em\s+)?[^|–]{2,40}\((SP|[A-Z]{2})\)\s*\|\s*/i, "")
    .replace(/^em\s+[^–|]{2,40}\/[A-Z]{2}\s*[–|-]\s*/i, "")
    .replace(/^[^–|/-]{2,40}\/SP\s*[–-]\s*/i, "") // "PRESIDENTE BERNARDES/SP - HONDA/CIVIC"
    .replace(/\s*[–-]\s*[^–-]{2,40}\/SP\s*$/i, "") // "VW CROSSFOX 2012 - Mirandópolis/SP"
    .replace(/\s*[–|-]\s*at[ée]\s+\d+%.*$/i, "")
    .replace(/^[-–\s]+/, "")
    .replace(/^(\d+\s*\(um\)\s*|um\s+)?ve[íi]culo\s+(de\s+)?(marca\s*\/?\s*modelo\s*,?\s*)?/i, "")
    .replace(/\s*\|\s*[^|]*$/, "")
    .trim();
  // Nome sem o carro ("Fabricação 2010", "Ano de fabricação 2009"): vale a marca/modelo da descrição.
  if (!pareceVeiculo(limpo)) return pelaFicha() ?? limpo;
  return limpo;
}

/** Página do lote → veículo, ou nada se o leilão não for judicial. */
export function lerLoteDegrau(html: string, r: Resumo, site: string): LoteColetado[] {
  const $ = cheerio.load(html);
  const info = new Map<string, string>();
  // "<strong>Vara: </strong> 1ª Vara Cível" em <li> ou separados por <br>, conforme o site.
  const bloco = $(".dg-lote-descricao-info").first().clone();
  bloco.find("strong").each((_, s) => {
    $(s).replaceWith(`¶${$(s).text().replace(/:\s*$/, "").trim()}§`);
  });
  for (const linha of bloco.text().replace(/\s+/g, " ").split("¶")) {
    const [k, v] = linha.split("§");
    const chave = normalizar(k ?? "").trim();
    const valor = (v ?? "").replace(/\s+/g, " ").trim();
    if (chave && valor) info.set(chave, valor);
  }
  const processo = extrairNumeroCNJ(info.get("numero do processo") ?? "") ?? undefined;
  const vara = info.get("vara");
  if (!processo && !vara) return [];

  const descricao = linhas($, ".dg-lote-descricao-txt").join("\n");
  const anexos = $(".dg-lote-anexos a[href]")
    .map((_, a) => ({ href: absoluta($(a).attr("href"), site), rotulo: $(a).text().trim() }))
    .get()
    .filter((a) => a.href);
  const editalUrl = (anexos.find((a) => /edital/i.test(a.rotulo)) ?? anexos[0])?.href;
  const fotos = $("img")
    .map((_, img) => $(img).attr("data-src") || $(img).attr("src"))
    .get()
    .filter((u) => /\/imagens\/(1200x1200|800x600|original)\//i.test(u));

  // Local: o do sitemap; se ele contradiz um processo do TJSP (ex.: "Brasília/DF"), vale o foro/comarca.
  const foro = info.get("foro") ?? info.get("comarca");
  const doForo = cidadeUf(foro);
  const tjsp = /\.8\.26\./.test(processo ?? "");
  let cidade = r.cidade?.replace(/^em\s+/i, "");
  let uf = r.uf;
  if (tjsp && uf && uf !== "SP") {
    cidade = doForo.cidade ?? (foro && !/tribunal/i.test(foro) ? foro.replace(/\/?\s*SP$/i, "").trim() : undefined);
    uf = "SP";
  }
  const doTexto = extrairDoTexto(`${r.titulo}\n${descricao}`);
  const campos = completar(definidos({ processo, vara, cidade, uf: uf ?? doForo.uf }), r.campos ?? {}, doTexto);
  return [
    {
      idExterno: r.idExterno,
      url: r.url,
      titulo: tituloDegrau(r.titulo, doTexto, descricao),
      descricao,
      fotos: fotos.length ? [...new Set(fotos)] : r.foto ? [r.foto] : [],
      editalUrl,
      campos,
    },
  ];
}

/** "/lote/leilao-de-veiculos-repasse/38384/" → "leilao-de-veiculos-repasse" (o leilão a que o lote pertence) */
function eventoDoLote(url: string): string {
  return /\/lote\/([^/]+)\//.exec(url)?.[1] ?? url;
}

function conectorDegrau(slug: string, nome: string, site: string): Conector {
  // Leilões (eventos) que já se mostraram não judiciais nesta varredura: os outros lotes deles nem são abertos.
  const naoJudiciais = new Set<string>();
  return {
    slug,
    nome,
    site,
    async listar() {
      naoJudiciais.clear();
      const { html } = await baixar(`${site}/sitemap.xml`);
      return lerSitemapDegrau(html, site);
    },
    async detalhar(r) {
      const evento = eventoDoLote(r.url);
      if (naoJudiciais.has(evento)) return [];
      const { html } = await baixar(r.url);
      const lotes = lerLoteDegrau(html, r, site);
      if (!lotes.length) naoJudiciais.add(evento);
      return lotes;
    },
  };
}

/** [domínio, nome, slug já usado no banco (se houver)] */
const SITES_DEGRAU: [string, string, string?][] = [
  ["positivoleiloes.com.br", "Positivo Leilões", "positivo"],
  ["silvaleiloes.com.br", "Silva Leilões", "silva"],
  ["leilaoeletronico.com.br", "Leilão Eletrônico"],
  ["leilaonet.com.br", "Leilão Net"],
  ["upleilao.com.br", "UP Leilão"],
  ["trustbid.com.br", "Trustbid"],
  ["actleiloes.com.br", "Act Leilões"],
  ["absolutaleiloes.com.br", "Absoluta Leilões"],
  ["adrianoapolinario.com.br", "Adriano Apolinário"],
  ["agsleiloes.com.br", "AGS Leilões"],
  ["agleiloes.com.br", "AG Leilões"],
  ["alienajud.com.br", "AlienaJud"],
  ["apabrfleiloes.com.br", "APA & BRF Leilões"],
  ["arremaxleiloes.com.br", "Arremax Leilões"],
  ["atrioleiloes.com.br", "Átrio Leilões"],
  ["bcoleiloes.com.br", "BCO Leilões"],
  ["casareisleiloes.com.br", "Casa Reis Leilões"],
  ["crisleiloes.com.br", "Cris Leilões"],
  ["leiloeiraerikamaciel.com.br", "Erika Maciel Leiloeira"],
  ["franklinleiloes.com.br", "Franklin Leilões"],
  ["impactoleiloes.com.br", "Impacto Leilões"],
  ["insigneleiloes.com.br", "Insigne Leilões"],
  ["ktzleiloes.com.br", "KTZ Leilões"],
  ["legalbidleilao.com.br", "Legal Bid"],
  ["leiloesmager.com.br", "Mager Leilões"],
  ["mesquitaleiloes.com.br", "Mesquita Leilões"],
  ["milhaoleiloes.com.br", "Milhão Leilões"],
  ["multipliqueleiloes.com.br", "Multiplique Leilões"],
  ["nacionalleiloes.com.br", "Nacional Leilões"],
  ["nrnleiloes.com.br", "NRN Leilões"],
  ["pecinileiloes.com.br", "Pecini Leilões"],
  ["peixotoleiloes.com.br", "Peixoto Leilões"],
  ["pinheiroleiloes.com.br", "Pinheiro Leilões"],
  ["portalbayit.com.br", "Portal Bayit"],
  ["projudleiloes.com.br", "Pró-Jud Leilões"],
  ["pulseleiloes.com.br", "Pulse Leilões"],
  ["pwleiloes.com.br", "PW Leilões"],
  ["raotaleiloes.com.br", "Raota Leilões"],
  ["selectleiloes.com.br", "Select Leilões"],
  ["silveiraleiloes.com.br", "Silveira Leilões"],
  ["sublimeleiloes.com.br", "Sublime Leilões"],
  ["tabaleiloes.com.br", "Taba Leilões"],
  ["telesleiloes.com.br", "Teles Leilões"],
  ["teza.com.br", "Teza Leilões"],
  ["douglasleiloeiro.com.br", "Tupinambá Leilões"],
  ["vendasjudiciais.com.br", "Vendas Judiciais"],
  ["vianaleiloes.com.br", "Viana Leilões"],
  ["vivaleiloes.com.br", "Viva Leilões"],
  ["zallileiloes.com.br", "Zalli Leilões"],
];

/** Leiloeiros (do diretório de leiloarias de SP) que usam a plataforma Degrau. */
export const DEGRAU: Conector[] = SITES_DEGRAU.map(([dominio, nome, slug]) =>
  conectorDegrau(slug ?? dominio, nome, `https://www.${dominio}`),
);
