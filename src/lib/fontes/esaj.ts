import * as cheerio from "cheerio";
import type { Movimentacao, Parte } from "@/lib/db/schema";

const BASE = "https://esaj.tjsp.jus.br/cpopg";
const UA = "Mozilla/5.0 (compatible; RadarLeilao/1.0)";

export type ResultadoEsaj = {
  numero: string;
  status: "ok" | "nao_encontrado" | "segredo" | "eproc" | "erro";
  codigoEsaj?: string;
  urlEsaj?: string;
  classe?: string;
  assunto?: string;
  foro?: string;
  vara?: string;
  juiz?: string;
  situacao?: string;
  distribuicao?: string;
  valorAcao?: string;
  partes: Parte[];
  movimentacoes: Movimentacao[];
  erro?: string;
};

/** Extrai e formata um número CNJ (NNNNNNN-DD.AAAA.J.TR.OOOO) de qualquer texto. */
export function extrairNumeroCNJ(texto: string | null | undefined): string | null {
  const m = /(\d{7})-?\.?(\d{2})\.?(\d{4})\.?(\d)\.?(\d{2})\.?(\d{4})/.exec(texto ?? "");
  if (!m) return null;
  return `${m[1]}-${m[2]}.${m[3]}.${m[4]}.${m[5]}.${m[6]}`;
}

/** Processos do TJSP têm segmento 8 (Justiça Estadual) e tribunal 26. */
export function ehTJSP(numero: string): boolean {
  return /^\d{7}-\d{2}\.\d{4}\.8\.26\.\d{4}$/.test(numero);
}

export function urlConsultaEsaj(numero: string): string {
  const [ini, foro] = [numero.slice(0, 15), numero.slice(-4)];
  const q = new URLSearchParams({
    cbPesquisa: "NUMPROC",
    numeroDigitoAnoUnificado: ini,
    foroNumeroUnificado: foro,
    "dadosConsulta.valorConsultaNuUnificado": numero,
    "dadosConsulta.tipoNuProcesso": "UNIFICADO",
  });
  return `${BASE}/search.do?${q}`;
}

const limpa = (s: string) => s.replace(/\u00a0/g, " ").replace(/\s+/g, " ").trim();

/** Lê a página show.do (dados principais e partes). */
export function lerPaginaProcesso(html: string, numero: string): Omit<ResultadoEsaj, "movimentacoes"> {
  const $ = cheerio.load(html);
  const txt = (id: string) => limpa($(`#${id}`).first().text()) || undefined;

  if (/Não existem informações disponíveis para os parâmetros informados/i.test(html)) {
    return { numero, status: "nao_encontrado", partes: [] };
  }
  // Incidente (cumprimento de sentença, precatória...): a página não tem #numeroProcesso nem #classeProcesso;
  // a classe e o número vêm juntos no título, "Cumprimento de sentença (0000555-81.2019.8.26.0315)".
  const tituloIncidente = limpa($(".unj-larger").first().text());
  const incidente = !$("#numeroProcesso").length && extrairNumeroCNJ(tituloIncidente) === numero && $("#varaProcesso, #foroProcesso").length > 0;
  // A janela de senha de toda página cita "segredo de justiça": só vale quando não há dados do processo.
  if (/segredo de justi[çc]a/i.test(html) && !$("#classeProcesso").length && !incidente) {
    return { numero, status: "segredo", partes: [] };
  }
  if (!$("#numeroProcesso").length && !incidente) {
    // Busca devolveu lista (vários processos) ou página inesperada.
    if (/eproc/i.test(html) && /migrad|tramita/i.test(html)) return { numero, status: "eproc", partes: [] };
    return { numero, status: "nao_encontrado", partes: [] };
  }

  const codigo = /processo\.codigo=([A-Z0-9]+)/.exec(html)?.[1];
  const partes: Parte[] = [];
  $("#tableTodasPartes tr, #tablePartesPrincipais tr").each((_, tr) => {
    const tipo = limpa($(tr).find(".tipoDeParticipacao").text());
    const htmlCel = $(tr).find(".nomeParteEAdvogado").html() ?? "";
    const nome = limpa(cheerio.load(htmlCel.split(/<br\s*\/?>/i)[0]).text());
    if (tipo && nome && !partes.some((p) => p.tipo === tipo && p.nome === nome)) partes.push({ tipo, nome });
  });

  const tags = $(".unj-tag")
    .map((_, e) => limpa($(e).text()))
    .get()
    .filter(Boolean);

  return {
    numero,
    status: "ok",
    codigoEsaj: codigo,
    urlEsaj: codigo ? `${BASE}/show.do?processo.codigo=${codigo}` : undefined,
    classe: txt("classeProcesso") ?? (incidente ? limpa(tituloIncidente.replace(/\(.*$/, "")) || undefined : undefined),
    assunto: txt("assuntoProcesso"),
    foro: txt("foroProcesso"),
    vara: txt("varaProcesso"),
    juiz: txt("juizProcesso"),
    distribuicao: txt("dataHoraDistribuicaoProcesso"),
    valorAcao: txt("valorAcaoProcesso"),
    situacao: tags.join(", ") || undefined,
    partes,
  };
}

/**
 * O e-SAJ marca como "Cancelado" o processo que foi para o eproc (o sistema novo do TJSP).
 * O processo segue vivo lá; aqui só não aparece mais nada depois da mudança.
 */
export function situacaoReal(situacao: string | undefined, movimentacoes: Movimentacao[]): string | undefined {
  const m = movimentacoes.find((x) => /migra[çc][ãa]o para outro sistema/i.test(`${x.titulo} ${x.texto ?? ""}`));
  if (!m) return situacao;
  const resto = (situacao ?? "").split(", ").filter((t) => t && !/^cancelad/i.test(t));
  return [`Migrado para o eproc em ${m.data}`, ...resto].join(", ");
}

/** Lê o HTML de carregarMovimentacoesAjax.do. Devolve as linhas e o cursor da próxima página. */
export function lerMovimentacoes(html: string): { movimentacoes: Movimentacao[]; cursor: string | null } {
  const $ = cheerio.load(`<table><tbody>${html}</tbody></table>`);
  const movimentacoes: Movimentacao[] = [];
  $("tr.containerMovimentacao").each((_, tr) => {
    const data = limpa($(tr).find(".dataMovimentacao").text());
    const cel = $(tr).find(".descricaoMovimentacao");
    const extra = limpa(cel.find("span").text());
    const c2 = cel.clone();
    c2.find("span").remove();
    const titulo = limpa(c2.text());
    if (data || titulo) movimentacoes.push({ data, titulo, ...(extra ? { texto: extra } : {}) });
  });
  const cursor =
    $("#cursorMovimentacoesPaginado").attr("value") ||
    $("#trCursorMovimentacoes input").attr("value") ||
    $("#trCursorMovimentacoes").attr("data-cursor") ||
    null;
  return { movimentacoes, cursor };
}

async function get(url: string, cookies: string[]): Promise<string> {
  const res = await fetch(url, {
    headers: { "User-Agent": UA, Cookie: cookies.join("; "), Accept: "text/html" },
    redirect: "follow",
    signal: AbortSignal.timeout(25_000),
  });
  for (const c of res.headers.getSetCookie?.() ?? []) cookies.push(c.split(";")[0]);
  if (!res.ok) throw new Error(`e-SAJ respondeu ${res.status}`);
  return res.text();
}

/** Consulta um processo no e-SAJ (1º grau) com até `paginas` páginas de movimentação. */
export async function consultarProcesso(numeroBruto: string, paginas = 12): Promise<ResultadoEsaj> {
  const numero = extrairNumeroCNJ(numeroBruto);
  if (!numero) return { numero: numeroBruto, status: "nao_encontrado", partes: [], movimentacoes: [], erro: "Número CNJ inválido" };
  if (!ehTJSP(numero)) {
    return {
      numero,
      status: "nao_encontrado",
      partes: [],
      movimentacoes: [],
      erro: "Processo não é da Justiça Estadual de SP (TJSP). Consulte no tribunal de origem.",
    };
  }
  try {
    const cookies: string[] = [];
    const html = await get(urlConsultaEsaj(numero), cookies);
    const dados = lerPaginaProcesso(html, numero);
    if (dados.status !== "ok" || !dados.codigoEsaj) return { ...dados, movimentacoes: [] };

    const movimentacoes: Movimentacao[] = [];
    let cursor: string | null = null;
    for (let i = 0; i < paginas; i++) {
      const q = new URLSearchParams({ "processo.codigo": dados.codigoEsaj });
      if (cursor) q.set("cursor", cursor);
      const pag = lerMovimentacoes(await get(`${BASE}/carregarMovimentacoesAjax.do?${q}`, cookies));
      movimentacoes.push(...pag.movimentacoes);
      if (!pag.cursor || pag.cursor === cursor || !pag.movimentacoes.length) break;
      cursor = pag.cursor;
    }
    return { ...dados, situacao: situacaoReal(dados.situacao, movimentacoes), movimentacoes };
  } catch (e) {
    return { numero, status: "erro", partes: [], movimentacoes: [], erro: (e as Error).message };
  }
}
