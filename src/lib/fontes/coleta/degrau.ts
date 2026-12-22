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
  if (!s || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(s)) return undefined;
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
  const doEndereco = /^leilao de veiculos?\b/i.test(nome);
  if (doEndereco && e.marca && e.modelo) {
    const ano = e.anoFabricacao && e.anoModelo ? ` ${e.anoFabricacao}/${e.anoModelo}` : e.anoModelo ? ` ${e.anoModelo}` : "";
    return `${e.marca} ${e.modelo}${ano}`;
  }
  if (doEndereco) return (descricao.split("\n")[0] ?? nome).slice(0, 120);
  return nome
    .replace(/^LOTE\s*\d+\s*[-–:]\s*/i, "")
    .replace(/^(em\s+)?[^|–]{2,40}\((SP|[A-Z]{2})\)\s*\|\s*/i, "")
    .replace(/^em\s+[^–|]{2,40}\/[A-Z]{2}\s*[–|-]\s*/i, "")
    .replace(/\s*[–|-]\s*at[ée]\s+\d+%.*$/i, "")
    .replace(/^VE[ÍI]CULO\s+/i, "")
    .replace(/\s*\|\s*[^|]*$/, "")
    .trim();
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

function conectorDegrau(slug: string, nome: string, site: string): Conector {
  return {
    slug,
    nome,
    site,
    async listar() {
      const { html } = await baixar(`${site}/sitemap.xml`);
      return lerSitemapDegrau(html, site);
    },
    async detalhar(r) {
      const { html } = await baixar(r.url);
      return lerLoteDegrau(html, r, site);
    },
  };
}

/** Leiloeiros de SP que usam a plataforma Degrau. */
export const DEGRAU: Conector[] = [
  conectorDegrau("positivo", "Positivo Leilões", "https://www.positivoleiloes.com.br"),
  conectorDegrau("silva", "Silva Leilões", "https://www.silvaleiloes.com.br"),
  conectorDegrau("leilaoeletronico.com.br", "Leilão Eletrônico", "https://www.leilaoeletronico.com.br"),
  conectorDegrau("leilaonet.com.br", "Leilão Net", "https://www.leilaonet.com.br"),
  conectorDegrau("upleilao.com.br", "UP Leilão", "https://www.upleilao.com.br"),
  conectorDegrau("trustbid.com.br", "Trustbid", "https://www.trustbid.com.br"),
];
