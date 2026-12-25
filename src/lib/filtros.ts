import type { Lote, Processo } from "@/lib/db/schema";
import { entraNoRadar, type Config, type RaioX } from "@/lib/raiox";
import { diaSP, rotuloDia, SEM_INFO, somarDias, type CampoLista, type Filtros, type Opcao } from "@/lib/filtros-url";

export * from "@/lib/filtros-url";

export type LoteComRaioX = {
  lote: Lote;
  /** Entrou no radar nas últimas 48h. */
  novo?: boolean;
  leiloeiro: string | null;
  processo: Processo | null;
  raiox: RaioX;
};

/** Data do próximo leilão do lote (a praça que está aberta), ou null se já encerrou ou não tem data. */
export function proximoLeilao(i: LoteComRaioX): Date | null {
  const p = i.raiox.valores.praca;
  return (p === "1a" ? i.lote.data1aPraca : p === "2a" || p === "unica" ? i.lote.data2aPraca : null) ?? null;
}
const diaDe = (i: LoteComRaioX) => {
  const d = proximoLeilao(i);
  return d ? diaSP(d) : null;
};

const norm = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const leiloeiroDe = (i: LoteComRaioX) => i.leiloeiro?.trim() || SEM_INFO;
const compradorDe = (i: LoteComRaioX) => i.lote.comprador ?? "confirmar";
const cidadeDe = (i: LoteComRaioX) => i.lote.cidade?.trim() || SEM_INFO;

/**
 * Aplica os filtros. `ignorar` deixa um filtro de lista de fora: serve para contar quantos lotes
 * cada opção daquele filtro traria, considerando todos os outros filtros já escolhidos.
 */
export function aplicarFiltros(todos: LoteComRaioX[], f: Filtros, cfg: Config, ignorar?: CampoLista): LoteComRaioX[] {
  let itens = todos;
  if (f.favoritos) itens = itens.filter((i) => i.lote.favorito);
  if (f.q) {
    const q = norm(f.q);
    itens = itens.filter((i) =>
      norm([i.lote.titulo, i.lote.marca, i.lote.modelo, i.lote.cidade, i.lote.processo, i.lote.placa, i.lote.comitente, i.leiloeiro].filter(Boolean).join(" ")).includes(q),
    );
  }
  if (f.veredito?.length && ignorar !== "veredito") itens = itens.filter((i) => f.veredito!.includes(i.raiox.veredito));
  if (f.origem?.length && ignorar !== "origem") itens = itens.filter((i) => f.origem!.includes(i.lote.origem ?? ""));
  if (f.comprador?.length && ignorar !== "comprador") itens = itens.filter((i) => f.comprador!.includes(compradorDe(i)));
  if (f.leiloeiro?.length && ignorar !== "leiloeiro") itens = itens.filter((i) => f.leiloeiro!.includes(leiloeiroDe(i)));
  if (f.cidade?.length && ignorar !== "cidade") itens = itens.filter((i) => f.cidade!.includes(cidadeDe(i)));
  if (f.dia?.length && ignorar !== "dia") itens = itens.filter((i) => f.dia!.includes(diaDe(i) ?? ""));
  if (f.praca === "radar") itens = itens.filter((i) => entraNoRadar(i.raiox.valores, cfg));
  else if (f.praca === "2a") itens = itens.filter((i) => i.raiox.valores.praca === "2a");
  else if (f.praca === "abertos") itens = itens.filter((i) => i.raiox.valores.praca !== "encerrado");
  const precoMax = Number(f.precoMax);
  if (precoMax > 0) itens = itens.filter((i) => (i.raiox.valores.custoTotal ?? Infinity) <= precoMax);
  if (f.descontoMin != null && f.descontoMin !== "") {
    const min = Number(f.descontoMin);
    if (Number.isFinite(min)) itens = itens.filter((i) => i.raiox.valores.descontoFipePct != null && i.raiox.valores.descontoFipePct >= min);
  }
  const anoMin = Number(f.anoMin);
  if (anoMin > 0) itens = itens.filter((i) => (i.lote.anoModelo ?? i.lote.anoFabricacao ?? 0) >= anoMin);
  if (f.parcelavel) itens = itens.filter((i) => i.raiox.valores.parcelamento?.aceita === true);
  return itens;
}

export function ordenar(itens: LoteComRaioX[], ordem = "nota"): LoteComRaioX[] {
  const encerra = (i: LoteComRaioX) => proximoLeilao(i)?.getTime() ?? Infinity;
  const ordens: Record<string, (a: LoteComRaioX, b: LoteComRaioX) => number> = {
    nota: (a, b) => b.raiox.nota - a.raiox.nota,
    desconto: (a, b) => (b.raiox.valores.descontoFipePct ?? -999) - (a.raiox.valores.descontoFipePct ?? -999),
    preco: (a, b) => (a.raiox.valores.custoTotal ?? Infinity) - (b.raiox.valores.custoTotal ?? Infinity),
    data: (a, b) => encerra(a) - encerra(b),
    lucro: (a, b) => (b.raiox.valores.revenda?.lucro ?? -Infinity) - (a.raiox.valores.revenda?.lucro ?? -Infinity),
  };
  return [...itens].sort(ordens[ordem] ?? ordens.nota);
}

/** Favoritos em dois grupos, cada um do leilão mais próximo para o mais distante (encerrados: o mais recente antes). */
export function separarFavoritos(itens: LoteComRaioX[]): { abertos: LoteComRaioX[]; encerrados: LoteComRaioX[] } {
  const fim = (i: LoteComRaioX) => (i.lote.data2aPraca ?? i.lote.data1aPraca)?.getTime() ?? 0;
  const encerrado = (i: LoteComRaioX) => i.raiox.valores.praca === "encerrado";
  return {
    abertos: ordenar(itens.filter((i) => !encerrado(i)), "data"),
    encerrados: itens.filter(encerrado).sort((a, b) => fim(b) - fim(a)),
  };
}

const ROTULO_VEREDITO: Record<string, string> = {
  recomendado: "Recomendado",
  atencao: "Atenção",
  nao_recomendado: "Não recomendado",
};

/** Opções de cada filtro de lista, com quantos lotes cada uma traria junto dos demais filtros. */
/** A agenda mostra até este número de dias com leilão (além de hoje e amanhã). */
export const DIAS_AGENDA = 21;

export function opcoesDosFiltros(todos: LoteComRaioX[], f: Filtros, cfg: Config, agora = new Date()): Record<CampoLista, Opcao[]> {
  const contar = (campo: CampoLista, chave: (i: LoteComRaioX) => string) => {
    const m = new Map<string, number>();
    for (const i of aplicarFiltros(todos, f, cfg, campo)) m.set(chave(i), (m.get(chave(i)) ?? 0) + 1);
    // As já escolhidas continuam na lista, mesmo que agora não tragam nenhum lote.
    for (const v of f[campo] ?? []) if (!m.has(v)) m.set(v, 0);
    return m;
  };
  const orig = contar("origem", (i) => i.lote.origem ?? "");
  const compr = contar("comprador", compradorDe);
  const vered = contar("veredito", (i) => i.raiox.veredito);
  const porQtd = (m: Map<string, number>): Opcao[] =>
    [...m].map(([valor, qtd]) => ({ valor, rotulo: valor, qtd })).sort((a, b) => b.qtd - a.qtd || a.rotulo.localeCompare(b.rotulo, "pt-BR"));
  return {
    veredito: Object.keys(ROTULO_VEREDITO).map((v) => ({ valor: v, rotulo: ROTULO_VEREDITO[v], qtd: vered.get(v) ?? 0 })),
    origem: [
      { valor: "banco", rotulo: "Banco", qtd: orig.get("banco") ?? 0 },
      { valor: "frota", rotulo: "Frota de empresa", qtd: orig.get("frota") ?? 0 },
    ],
    comprador: [
      { valor: "cpf", rotulo: "Aceita CPF", qtd: compr.get("cpf") ?? 0 },
      { valor: "confirmar", rotulo: "A confirmar", qtd: compr.get("confirmar") ?? 0 },
      { valor: "cnpj", rotulo: "Só CNPJ de revenda", qtd: compr.get("cnpj") ?? 0 },
    ],
    leiloeiro: porQtd(contar("leiloeiro", leiloeiroDe)),
    cidade: porQtd(contar("cidade", cidadeDe)),
    dia: agenda(contar("dia", (i) => diaDe(i) ?? ""), f.dia ?? [], diaSP(agora)),
  };
}

/** Hoje, amanhã e os próximos dias que têm leilão, com quantos cada um tem. Dias escolhidos também entram. */
function agenda(qtd: Map<string, number>, escolhidos: string[], hoje: string): Opcao[] {
  const comLeilao = [...qtd.keys()].filter((d) => d && d >= hoje).sort().slice(0, DIAS_AGENDA);
  const dias = new Set([hoje, somarDias(hoje, 1), ...comLeilao, ...escolhidos]);
  return [...dias].sort().map((d) => ({ valor: d, rotulo: rotuloDia(d, hoje), qtd: qtd.get(d) ?? 0 }));
}
