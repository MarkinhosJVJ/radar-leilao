import "server-only";
import { conferenciaAutomatica } from "@/lib/raiox/conferencia";
import { and, desc, eq } from "drizzle-orm";
import { getDb } from "@/lib/db";
import {
  conferencias,
  configuracoes,
  leiloeiros,
  lotes,
  processos,
  type ItemConferencia,
  type Lote,
  type NovoLote,
  type Processo,
} from "@/lib/db/schema";
import { consultarProcesso, extrairNumeroCNJ } from "@/lib/fontes/esaj";
import { CONFIG_PADRAO, entraNoRadar, raioX, type Config, type RaioX } from "@/lib/raiox";

export async function getConfig(): Promise<Config> {
  const db = await getDb();
  const [row] = await db.select().from(configuracoes).where(eq(configuracoes.id, 1));
  return { ...CONFIG_PADRAO, ...((row?.dados as Partial<Config>) ?? {}) };
}

export async function salvarConfig(c: Partial<Config>) {
  const db = await getDb();
  const atual = await getConfig();
  const dados = { ...atual, ...c };
  await db
    .insert(configuracoes)
    .values({ id: 1, dados })
    .onConflictDoUpdate({ target: configuracoes.id, set: { dados } });
}

function processoParaRaioX(p: Processo | null) {
  return p ? { status: p.status, situacao: p.situacao, classe: p.classe, movimentacoes: p.movimentacoes } : null;
}

export type LoteComRaioX = {
  lote: Lote;
  /** Entrou no radar nas últimas 48h. */
  novo?: boolean;
  leiloeiro: string | null;
  processo: Processo | null;
  raiox: RaioX;
};

export type Filtros = {
  q?: string;
  veredito?: string;
  praca?: string;
  precoMax?: string;
  parcelavel?: string;
  favoritos?: string;
  ordem?: string;
};

export async function listarLotes(f: Filtros = {}): Promise<LoteComRaioX[]> {
  const db = await getDb();
  const cfg = await getConfig();
  const rows = await db
    .select({ lote: lotes, leiloeiro: leiloeiros.nome, processo: processos })
    .from(lotes)
    .leftJoin(leiloeiros, eq(lotes.leiloeiroId, leiloeiros.id))
    .leftJoin(processos, eq(lotes.processo, processos.numero))
    .where(f.favoritos ? eq(lotes.favorito, true) : undefined)
    .orderBy(desc(lotes.criadoEm));

  const agora = new Date();
  let itens = rows.map((r) => ({
    lote: r.lote,
    leiloeiro: r.leiloeiro,
    processo: r.processo,
    raiox: raioX(r.lote, processoParaRaioX(r.processo), cfg, agora),
    novo: agora.getTime() - r.lote.criadoEm.getTime() < 48 * 3_600_000,
  }));

  const norm = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  if (f.q) {
    const q = norm(f.q);
    itens = itens.filter((i) =>
      norm([i.lote.titulo, i.lote.marca, i.lote.modelo, i.lote.cidade, i.lote.processo].filter(Boolean).join(" ")).includes(q),
    );
  }
  if (f.veredito) itens = itens.filter((i) => i.raiox.veredito === f.veredito);
  if (f.praca === "radar") itens = itens.filter((i) => entraNoRadar(i.lote, i.raiox.valores, cfg));
  else if (f.praca === "2a") itens = itens.filter((i) => i.raiox.valores.praca === "2a");
  else if (f.praca === "abertos") itens = itens.filter((i) => i.raiox.valores.praca !== "encerrado");
  if (f.precoMax) {
    const max = Number(f.precoMax);
    if (max > 0) itens = itens.filter((i) => (i.raiox.valores.custoTotal ?? Infinity) <= max);
  }
  if (f.parcelavel) itens = itens.filter((i) => i.raiox.valores.parcelamento?.aceita === true);

  const ordens: Record<string, (a: LoteComRaioX, b: LoteComRaioX) => number> = {
    nota: (a, b) => b.raiox.nota - a.raiox.nota,
    desconto: (a, b) => (b.raiox.valores.descontoFipePct ?? -999) - (a.raiox.valores.descontoFipePct ?? -999),
    preco: (a, b) => (a.raiox.valores.custoTotal ?? Infinity) - (b.raiox.valores.custoTotal ?? Infinity),
    data: (a, b) => (a.lote.data2aPraca?.getTime() ?? Infinity) - (b.lote.data2aPraca?.getTime() ?? Infinity),
    lucro: (a, b) => (b.raiox.valores.revenda?.lucro ?? -Infinity) - (a.raiox.valores.revenda?.lucro ?? -Infinity),
  };
  return itens.sort(ordens[f.ordem ?? "nota"] ?? ordens.nota);
}

export async function obterLote(id: number) {
  const db = await getDb();
  const [r] = await db
    .select({ lote: lotes, leiloeiro: leiloeiros, processo: processos, conferencia: conferencias })
    .from(lotes)
    .leftJoin(leiloeiros, eq(lotes.leiloeiroId, leiloeiros.id))
    .leftJoin(processos, eq(lotes.processo, processos.numero))
    .leftJoin(conferencias, eq(conferencias.loteId, lotes.id))
    .where(eq(lotes.id, id));
  if (!r) return null;
  const cfg = await getConfig();
  const proc = processoParaRaioX(r.processo);
  const rx = raioX(r.lote, proc, cfg);
  const auto = conferenciaAutomatica({ lote: r.lote, raiox: rx, processo: proc, leiloeiro: r.leiloeiro, cfg });
  return { ...r, cfg, raiox: rx, auto };
}

export async function listarLeiloeiros() {
  const db = await getDb();
  return db.select().from(leiloeiros).orderBy(leiloeiros.nome);
}

export async function idLeiloeiro(slug: string): Promise<number | null> {
  const db = await getDb();
  const [l] = await db.select({ id: leiloeiros.id }).from(leiloeiros).where(eq(leiloeiros.slug, slug));
  return l?.id ?? null;
}

/** Descobre o leiloeiro pelo domínio do link. */
export async function leiloeiroPorUrl(url: string): Promise<number | null> {
  try {
    const host = new URL(url).hostname.replace(/^www\./, "");
    const todos = await listarLeiloeiros();
    const l = todos.find((x) => x.site && new URL(x.site).hostname.replace(/^www\./, "") === host);
    return l?.id ?? idLeiloeiro("manual");
  } catch {
    return idLeiloeiro("manual");
  }
}

export async function criarLote(dados: NovoLote): Promise<number> {
  const db = await getDb();
  const processo = extrairNumeroCNJ(dados.processo ?? "") ?? dados.processo ?? null;
  if (dados.leiloeiroId && dados.idExterno) {
    const [existe] = await db
      .select({ id: lotes.id })
      .from(lotes)
      .where(and(eq(lotes.leiloeiroId, dados.leiloeiroId), eq(lotes.idExterno, dados.idExterno)));
    if (existe) {
      await db.update(lotes).set({ ...dados, processo, atualizadoEm: new Date() }).where(eq(lotes.id, existe.id));
      return existe.id;
    }
  }
  const [novo] = await db.insert(lotes).values({ ...dados, processo }).returning({ id: lotes.id });
  return novo.id;
}

export async function atualizarLote(id: number, dados: Partial<NovoLote>) {
  const db = await getDb();
  if (dados.processo !== undefined) dados.processo = extrairNumeroCNJ(dados.processo ?? "") ?? dados.processo;
  await db.update(lotes).set({ ...dados, atualizadoEm: new Date() }).where(eq(lotes.id, id));
}

export async function excluirLote(id: number) {
  const db = await getDb();
  await db.delete(lotes).where(eq(lotes.id, id));
}

/** Consulta o e-SAJ e guarda o resultado. */
export async function atualizarProcesso(numero: string) {
  const db = await getDb();
  const r = await consultarProcesso(numero);
  const dados = {
    numero: r.numero,
    codigoEsaj: r.codigoEsaj ?? null,
    urlEsaj: r.urlEsaj ?? null,
    classe: r.classe ?? null,
    assunto: r.assunto ?? null,
    foro: r.foro ?? null,
    vara: r.vara ?? null,
    juiz: r.juiz ?? null,
    situacao: r.situacao ?? null,
    distribuicao: r.distribuicao ?? null,
    valorAcao: r.valorAcao ?? null,
    partes: r.partes,
    movimentacoes: r.movimentacoes,
    status: r.status,
    erro: r.erro ?? null,
    consultadoEm: new Date(),
  };
  // Não apaga um resultado bom por causa de uma falha temporária.
  if (r.status === "erro") {
    const [antigo] = await db.select().from(processos).where(eq(processos.numero, r.numero));
    if (antigo?.status === "ok") return r;
  }
  await db.insert(processos).values(dados).onConflictDoUpdate({ target: processos.numero, set: dados });
  return r;
}

export async function salvarConferencia(loteId: number, itens: ItemConferencia[], conferido: boolean) {
  const db = await getDb();
  const set = { itens, conferidoPorHumano: conferido, atualizadoEm: new Date() };
  await db
    .insert(conferencias)
    .values({ loteId, ...set })
    .onConflictDoUpdate({ target: conferencias.loteId, set });
}
