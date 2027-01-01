import "server-only";
import { and, desc, eq, gt, inArray, isNotNull, isNull, lt, or, sql } from "drizzle-orm";
import { getDb, type DB } from "@/lib/db";
import { coletas, conferencias, fipeCache, leiloeiros, lotes, processos, type Coleta, type Lote, type NovoLote } from "@/lib/db/schema";
import { CONECTORES, GRUPOS, type Conector, type LoteColetado, type Resumo } from "@/lib/fontes/coleta";
import { definidos, ehCarro } from "@/lib/fontes/coleta/util";
import { ehTJSP, extrairNumeroCNJ } from "@/lib/fontes/esaj";
import { limitarConsultasFipe, SemOrcamentoFipe, usarCacheFipe } from "@/lib/fontes/fipe";
import { fipeAutomatica } from "@/lib/fontes/fipe-auto";
import { ehNovaRodada, trocarRodada } from "@/lib/rodada";
import { atualizarEncerrados, registrarLances } from "@/lib/lances";
import { lerEdital } from "@/lib/fontes/edital";
import { conectorExtra, conectorJudicial } from "@/lib/fontes/coleta/sodre-cartoes";
import type { CartaoSodre } from "@/lib/fontes/coleta/sodre";
import type { Origem } from "@/lib/fontes/coleta/comitente";
import { atualizarProcesso } from "@/lib/dados";

/**
 * Varredura automática: abre os sites dos leiloeiros, grava os lotes de carros judiciais de SP,
 * consulta o processo no e-SAJ e procura a FIPE. Roda sozinha (agendador) ou pelo botão "Buscar agora".
 */
export type OpcoesVarredura = {
  /** Só estas fontes (slugs). Padrão: todas. */
  fontes?: string[];
  /** Páginas de lote abertas por fonte em cada varredura (o resto fica para a próxima). */
  limiteDetalhes?: number;
  /** Consultas à API da FIPE por varredura. */
  limiteFipe?: number;
  /** Processos consultados no e-SAJ por varredura. */
  limiteEsaj?: number;
  /** Tempo máximo da varredura; ao passar, encerra o que falta como "parcial". */
  prazoMs?: number;
  log?: (msg: string) => void;
};

const HORA = 3_600_000;
// Na Vercel cada execução dura no máximo 5 min: prazo e trava curtos. Num servidor comum, folga maior.
const NA_VERCEL = !!process.env.VERCEL;
const TRAVA_MS = NA_VERCEL ? 6 * 60_000 : HORA;
const PRAZO_PADRAO = NA_VERCEL ? 270_000 : 30 * 60_000;
const env = (k: string, padrao: number) => {
  const n = Number(process.env[k]);
  return Number.isFinite(n) && n > 0 ? n : padrao;
};

export type ResultadoVarredura = { coletas: Coleta[]; fipe: number; processos: number; pulada?: string };

// Fica no globalThis: a rota da API, as ações e o agendador podem ter cópias separadas deste módulo.
const g = globalThis as unknown as { __radarVarredura?: Promise<ResultadoVarredura> | null };

/** Evita duas varreduras ao mesmo tempo (no mesmo processo e entre processos, pelo banco). */
export async function varrer(op: OpcoesVarredura = {}): Promise<ResultadoVarredura> {
  if (g.__radarVarredura) return { coletas: [], fipe: 0, processos: 0, pulada: "Já existe uma varredura em andamento." };
  const db = await getDb();
  const [ativa] = await db
    .select({ id: coletas.id })
    .from(coletas)
    .where(and(eq(coletas.status, "rodando"), gt(coletas.inicio, new Date(Date.now() - TRAVA_MS))))
    .limit(1);
  if (ativa) return { coletas: [], fipe: 0, processos: 0, pulada: "Já existe uma varredura em andamento." };
  const p = executar(db, op).finally(() => (g.__radarVarredura = null));
  g.__radarVarredura = p;
  return p;
}

export function varreduraEmAndamento() {
  return !!g.__radarVarredura;
}

async function executar(db: DB, op: OpcoesVarredura): Promise<ResultadoVarredura> {
  const log = op.log ?? (() => {});
  const fim = Date.now() + (op.prazoMs ?? env("COLETA_PRAZO_MS", PRAZO_PADRAO));
  // "degrau" / "sishp" = todos os sites daquela plataforma de uma vez (um só agendamento).
  const conectores = CONECTORES.filter(
    (c) => !op.fontes || op.fontes.includes(c.slug) || Object.entries(GRUPOS).some(([g, cs]) => op.fontes!.includes(g) && cs.includes(c)),
  );
  // Coletas que ficaram "rodando" porque o servidor caiu no meio.
  await db
    .update(coletas)
    .set({ status: "erro", fim: new Date(), erros: sql`${coletas.erros} || '["Interrompida (servidor reiniciou)."]'::jsonb` })
    .where(and(eq(coletas.status, "rodando"), lt(coletas.inicio, new Date(Date.now() - TRAVA_MS))));

  const feitas: Coleta[] = [];
  // Guarda o último minuto para ler os editais e buscar FIPE/processos.
  for (const c of conectores) {
    feitas.push(await coletarFonte(db, c, { ...op, log }, fim - 60_000));
  }
  await registrarLances(db).catch((e) => log(`Histórico de lances: ${(e as Error).message}`));
  await atualizarEncerrados(db).catch((e) => log(`Encerrados: ${(e as Error).message}`));
  await completarEditais(db, env("COLETA_LIMITE_EDITAIS", 80), fim - 20_000, log);
  const fipe = await completarFipe(db, op.limiteFipe ?? env("COLETA_LIMITE_FIPE", 200), fim, log);
  const proc = await completarProcessos(db, op.limiteEsaj ?? env("COLETA_LIMITE_ESAJ", 40), fim, log);
  return { coletas: feitas, fipe, processos: proc };
}

/** SP: pela cidade/UF da listagem; agregador do TJSP já vem filtrado. */
const ehDeSP = (r: Resumo) => !r.uf || r.uf.toUpperCase() === "SP";

async function coletarFonte(db: DB, c: Conector, op: OpcoesVarredura, fim: number): Promise<Coleta> {
  const log = op.log!;
  const [reg] = await db.insert(coletas).values({ fonte: c.slug }).returning();
  const n = { encontrados: 0, novos: 0, atualizados: 0, ignorados: 0 };
  const erros: string[] = [];
  let parcial = false;
  try {
    const fonteId = await garantirLeiloeiro(db, { slug: c.slug, nome: c.nome, site: c.site }, c.slug);
    const lista = await c.listar();
    const alvo = lista.filter((r) => (r.judicial || r.extrajudicial) && ehCarro(r.titulo) && (r.foraDeSP || ehDeSP(r)));
    n.encontrados = alvo.length;
    n.ignorados = lista.length - alvo.length;
    log(`${c.nome}: ${lista.length} na lista, ${alvo.length} carros para o radar`);

    let detalhes = 0;
    const limite = op.limiteDetalhes ?? env("COLETA_LIMITE_DETALHES", 80);
    for (const r of alvo) {
      const existentes = await db
        .select()
        .from(lotes)
        .where(or(eq(lotes.idExterno, r.idExterno), sql`${lotes.idExterno} like ${r.idExterno + "-%"}`));
      const daFonte = existentes.filter((l) => l.fonte === c.slug || (!l.fonte && l.leiloeiroId === fonteId));
      const recente = daFonte.length > 0 && daFonte.every((l) => l.detalhadoEm && Date.now() - l.detalhadoEm.getTime() < 12 * HORA);

      if (recente || detalhes >= limite || Date.now() > fim) {
        if (!recente) parcial = true;
        // Sem abrir a página: só marca como visto e atualiza praças/lance da listagem.
        for (const l of daFonte) {
          await db
            .update(lotes)
            .set({ ...definidos(pracas(r.campos)), vistoNaFonteEm: new Date() })
            .where(eq(lotes.id, l.id));
        }
        continue;
      }

      detalhes++;
      let itens: LoteColetado[];
      try {
        itens = await c.detalhar(r);
      } catch (e) {
        erros.push(`${r.url}: ${(e as Error).message}`);
        continue;
      }
      for (const d of itens) {
        // A listagem às vezes não diz o tipo; a página do lote diz.
        if (!ehCarro(`${d.titulo} ${d.campos.marca ?? ""} ${d.campos.modelo ?? ""} ${d.descricao.slice(0, 400)}`)) {
          n.ignorados++;
          continue;
        }
        // A listagem pode não dizer o estado ("não informado"); a página do lote diz.
        // Se o lote já está no radar, atualiza mesmo assim: senão ele fica parado com o lugar errado.
        if (!daFonte.length && !r.foraDeSP && d.campos.uf && d.campos.uf.toUpperCase() !== "SP") {
          n.ignorados++;
          continue;
        }
        const r2 = await gravar(db, c, fonteId, d);
        if (r2 === "novo") n.novos++;
        else if (r2 === "atualizado") n.atualizados++;
        else n.ignorados++;
      }
    }
  } catch (e) {
    erros.push((e as Error).message);
  }
  const status = erros.length && !n.novos && !n.atualizados ? "erro" : erros.length || parcial ? "parcial" : "ok";
  const [final] = await db
    .update(coletas)
    .set({ ...n, erros: erros.slice(0, 20), status, fim: new Date() })
    .where(eq(coletas.id, reg.id))
    .returning();
  log(`${c.nome}: ${n.novos} novos, ${n.atualizados} atualizados${erros.length ? `, ${erros.length} erros` : ""}`);
  return final;
}

/**
 * Lotes que o navegador da pessoa leu e enviou (sites que barram robôs, como o Leilão VIP).
 * Grava como uma coleta comum e já busca FIPE e processo dos novos.
 */
export async function receberDoNavegador(
  fonte: { slug: string; nome: string; site: string },
  itens: LoteColetado[],
  lidos: number,
): Promise<Coleta> {
  const db = await getDb();
  const [reg] = await db.insert(coletas).values({ fonte: fonte.slug }).returning();
  const n = { encontrados: itens.length, novos: 0, atualizados: 0, ignorados: lidos - itens.length };
  const erros: string[] = [];
  const c: Conector = { ...fonte, listar: async () => [], detalhar: async () => [] };
  try {
    const fonteId = await garantirLeiloeiro(db, fonte, fonte.slug);
    for (const d of itens) {
      const carro = ehCarro(`${d.titulo} ${d.campos.marca ?? ""} ${d.campos.modelo ?? ""} ${d.descricao.slice(0, 400)}`);
      if (!carro || (d.campos.uf && d.campos.uf.toUpperCase() !== "SP")) {
        n.ignorados++;
        continue;
      }
      const r = await gravar(db, c, fonteId, d);
      if (r === "novo") n.novos++;
      else if (r === "atualizado") n.atualizados++;
      else n.ignorados++;
    }
    await registrarLances(db);
    await atualizarEncerrados(db);
    // FIPE e processo primeiro (rápidos); os editais (PDF) com o tempo que sobrar.
    const fim = Date.now() + 60_000;
    const log = (m: string) => console.log(`[${fonte.slug}] ${m}`);
    await completarFipe(db, 30, fim - 35_000, log);
    await completarProcessos(db, 15, fim - 20_000, log);
    await completarEditais(db, 20, fim, log);
  } catch (e) {
    erros.push((e as Error).message);
  }
  const [final] = await db
    .update(coletas)
    .set({ ...n, erros, status: erros.length ? "erro" : "ok", fim: new Date() })
    .where(eq(coletas.id, reg.id))
    .returning();
  return final;
}

/**
 * Cartões da Sodré lidos no Chrome da pessoa (a Sodré barra o navegador do radar).
 * Judiciais e banco/frota seguem pelos coletores de sempre, com a lista vinda do navegador.
 */
export async function receberSodre(cartoes: CartaoSodre[], log: (m: string) => void = (m) => console.log(`[sodre] ${m}`)): Promise<Coleta[]> {
  const db = await getDb();
  const fim = Date.now() + (NA_VERCEL ? 240_000 : 10 * 60_000);
  const ids = cartoes.map((c) => `sodre-${/\/lote\/(\d+)/.exec(c.href)?.[1]}`);
  const ja = ids.length
    ? await db
        .select({ idExterno: lotes.idExterno, origem: lotes.origem, comitente: lotes.comitente })
        .from(lotes)
        .where(and(eq(lotes.fonte, "sodre-extra"), inArray(lotes.idExterno, ids)))
    : [];
  const conhecidos = new Map(
    ja.filter((l) => l.idExterno && l.comitente && (l.origem === "banco" || l.origem === "frota")).map((l) => [l.idExterno!, { origem: l.origem as Origem, nome: l.comitente! }]),
  );
  const feitas: Coleta[] = [];
  for (const c of [conectorJudicial(cartoes), conectorExtra(cartoes, conhecidos)]) {
    if ((await c.listar()).length) feitas.push(await coletarFonte(db, c, { log }, fim - 60_000));
  }
  await registrarLances(db).catch((e) => log(`Histórico de lances: ${(e as Error).message}`));
  await atualizarEncerrados(db).catch((e) => log(`Encerrados: ${(e as Error).message}`));
  await completarFipe(db, 30, fim - 35_000, log);
  await completarProcessos(db, 15, fim - 20_000, log);
  await completarEditais(db, 20, fim, log);
  return feitas;
}

function pracas(k?: Partial<LoteColetado["campos"]>) {
  return {
    data1aPraca: k?.data1aPraca,
    lanceMinimo1a: k?.lanceMinimo1a,
    data2aPraca: k?.data2aPraca,
    lanceMinimo2a: k?.lanceMinimo2a,
    lanceAtual: k?.lanceAtual,
  };
}

async function garantirLeiloeiro(db: DB, l: { slug: string; nome: string; site: string }, conector?: string) {
  const [existe] = await db.select({ id: leiloeiros.id }).from(leiloeiros).where(eq(leiloeiros.slug, l.slug));
  if (existe) return existe.id;
  // Mesmo site com outro slug (ex.: leiloeiro do seed achado pelo Publicjud).
  const host = (u: string) => {
    try {
      return new URL(u).hostname.replace(/^www\./, "");
    } catch {
      return "";
    }
  };
  const todos = await db.select({ id: leiloeiros.id, site: leiloeiros.site }).from(leiloeiros);
  const mesmo = todos.find((x) => x.site && host(x.site) === host(l.site));
  if (mesmo) return mesmo.id;
  const [novo] = await db
    .insert(leiloeiros)
    .values({ ...l, conector: conector ?? null })
    .returning({ id: leiloeiros.id });
  return novo.id;
}

/** Campos que a pessoa pode ter corrigido: a coleta só preenche quando estão vazios. */
const IDENTIDADE = ["marca", "modelo", "anoFabricacao", "anoModelo", "placa", "chassi", "renavam", "cor", "combustivel", "km", "processo", "vara"] as const;

async function gravar(db: DB, c: Conector, fonteId: number, d: LoteColetado): Promise<"novo" | "atualizado" | "ignorado"> {
  const k = d.campos;
  const leiloeiroId = d.leiloeiro ? await garantirLeiloeiro(db, d.leiloeiro) : fonteId;
  const processo = extrairNumeroCNJ(k.processo ?? "") ?? k.processo;
  const agora = new Date();
  const dados: NovoLote = {
    ...definidos({ ...k, processo }),
    titulo: d.titulo || k.titulo || "Lote sem título",
    descricao: d.descricao,
    textoEdital: d.textoEdital,
    url: d.url,
    editalUrl: d.editalUrl,
    localGuarda: d.localGuarda,
    // Logos e imagens genéricas do site não são foto do carro.
    fotos: d.fotos.filter((u) => !/logo|tjsp\.png|sem[-_]?foto|placeholder|no[-_]?image/i.test(u)).map((url) => ({ url })),
    leiloeiroId,
    idExterno: d.idExterno,
    fonte: c.slug,
    tipo: d.direta ? "direta" : d.extrajudicial ? "extrajudicial" : "judicial",
    origem: d.extrajudicial?.origem,
    comitente: d.direta?.comitente ?? d.extrajudicial?.comitente,
    comprador: d.direta?.comprador,
    taxas: d.extrajudicial?.taxas ?? d.taxas,
    vistoNaFonteEm: agora,
    detalhadoEm: agora,
  };

  const [atual] = await db
    .select()
    .from(lotes)
    .where(and(eq(lotes.idExterno, d.idExterno), or(eq(lotes.fonte, c.slug), eq(lotes.leiloeiroId, leiloeiroId))));

  // O mesmo carro já veio de outra fonte? (mesmo chassi ou placa)
  const outro = atual ? undefined : await mesmoVeiculo(db, k.chassi, k.placa);
  const antigo = atual ?? outro;
  // O carro não vendeu e voltou em outro leilão (às vezes com outro número ou em outro site):
  // o mesmo lote passa a mostrar o leilão novo, com o favorito e as anotações.
  if (antigo && ehNovaRodada(antigo, dados)) {
    await db.update(lotes).set(trocarRodada(antigo, mesclar(antigo, dados), dados)).where(eq(lotes.id, antigo.id));
    // A conferência era do edital anterior.
    await db.update(conferencias).set({ conferidoPorHumano: false }).where(eq(conferencias.loteId, antigo.id));
    return "atualizado";
  }
  if (outro) {
    // Agregador não sobrescreve o site do leiloeiro; o site do leiloeiro assume o lote do agregador.
    if (c.slug === "publicjud" || outro.fonte !== "publicjud") return "ignorado";
    await db.update(lotes).set(mesclar(outro, dados)).where(eq(lotes.id, outro.id));
    return "atualizado";
  }
  if (atual) {
    await db.update(lotes).set(mesclar(atual, dados)).where(eq(lotes.id, atual.id));
    return "atualizado";
  }
  await db.insert(lotes).values(dados);
  return "novo";
}

async function mesmoVeiculo(db: DB, chassi?: string, placa?: string): Promise<Lote | undefined> {
  const conds = [];
  if (chassi && chassi.length >= 11) conds.push(eq(lotes.chassi, chassi));
  if (placa && placa.length >= 7) conds.push(eq(lotes.placa, placa));
  if (!conds.length) return undefined;
  const [l] = await db.select().from(lotes).where(or(...conds)).orderBy(desc(lotes.criadoEm)).limit(1);
  return l;
}

/** Atualiza o que vem do site sem apagar o que a pessoa escreveu ou corrigiu. */
function mesclar(atual: Lote, novo: NovoLote): Partial<NovoLote> {
  const out: Partial<NovoLote> = { ...definidos(novo), atualizadoEm: new Date() };
  for (const campo of IDENTIDADE) {
    if (atual[campo] != null && atual[campo] !== "") delete out[campo];
  }
  if (!novo.fotos?.length) delete out.fotos;
  return out;
}

/**
 * Baixa o PDF do edital dos lotes que ainda não têm o texto e guarda o texto:
 * é dele que saem quem paga os débitos, parcelamento e outros alertas.
 */
export async function completarEditais(db: DB, limite: number, fim: number, log: (s: string) => void) {
  const semana = new Date(Date.now() - 7 * 24 * HORA);
  const pendentes = await db
    .select({ id: lotes.id, editalUrl: lotes.editalUrl })
    .from(lotes)
    .where(
      and(
        isNotNull(lotes.editalUrl),
        or(isNull(lotes.textoEdital), eq(lotes.textoEdital, "")),
        or(isNull(lotes.editalLidoEm), lt(lotes.editalLidoEm, semana)),
        eq(lotes.situacao, "aberto"),
      ),
    )
    .orderBy(desc(lotes.criadoEm))
    .limit(limite);
  // O mesmo PDF serve vários lotes (edital do leilão inteiro).
  const cache = new Map<string, string | null>();
  let lidos = 0;
  for (const l of pendentes) {
    if (Date.now() > fim) break;
    const url = l.editalUrl!;
    let texto: string | null = null;
    try {
      if (!cache.has(url)) cache.set(url, await lerEdital(url));
      texto = cache.get(url) ?? null;
    } catch (e) {
      cache.set(url, null);
      log(`Edital ${url}: ${(e as Error).message}`);
    }
    await db
      .update(lotes)
      .set({ editalLidoEm: new Date(), ...(texto ? { textoEdital: texto } : {}) })
      .where(eq(lotes.id, l.id));
    if (texto) lidos++;
  }
  if (pendentes.length) log(`Editais: ${lidos} de ${pendentes.length} lidos`);
  return lidos;
}

/** Busca a FIPE dos lotes que ainda não têm, com cache no banco e limite de consultas. */
async function completarFipe(db: DB, limite: number, fim: number, log: (s: string) => void) {
  usarCacheFipe(cacheNoBanco(db));
  limitarConsultasFipe(limite);
  const mes = inicioDoMes();
  // Lote sem FIPE nunca é descartado: tenta de novo todo dia (a busca vai melhorando).
  // As achadas pelo sistema são refeitas todo mês, nos leilões abertos; a que a pessoa escolheu fica como está.
  const ontem = new Date(Date.now() - 20 * HORA);
  const pendentes = await db
    .select()
    .from(lotes)
    .where(
      and(
        or(
          isNull(lotes.fipeValor),
          and(
            eq(lotes.fipeAuto, true),
            eq(lotes.situacao, "aberto"),
            or(isNull(lotes.fipeTentadaEm), lt(lotes.fipeTentadaEm, mes)),
            or(isNull(lotes.data2aPraca), gt(lotes.data2aPraca, new Date())),
          ),
        ),
        isNotNull(lotes.marca),
        isNotNull(lotes.modelo),
        // O ano pode vir do título, do texto ou do chassi.
        or(isNotNull(lotes.anoModelo), isNotNull(lotes.anoFabricacao), isNotNull(lotes.chassi)),
        or(isNull(lotes.fipeTentadaEm), lt(lotes.fipeTentadaEm, ontem)),
      ),
    )
    // Primeiro os que não têm FIPE; em cada grupo, o leilão que acontece antes.
    .orderBy(sql`${lotes.fipeValor} is not null`, sql`coalesce(${lotes.data2aPraca}, ${lotes.data1aPraca}) asc nulls last`, desc(lotes.criadoEm))
    .limit(80);
  let achados = 0;
  for (const l of pendentes) {
    if (Date.now() > fim) break;
    try {
      const v = await fipeAutomatica(l);
      await db
        .update(lotes)
        .set(
          v
            ? {
                fipeValor: v.valor,
                fipeMinimo: v.minimo,
                fipeMaximo: v.maximo,
                fipeCodigo: v.codigoFipe,
                // Avisa quando a FIPE é de um ano vizinho (o ano exato não existe na tabela).
                fipeModelo: l.anoModelo && v.anoModelo !== l.anoModelo ? `${v.modelo} · ano ${v.anoModelo} (aproximado)` : v.modelo,
                fipeReferencia: v.mesReferencia,
                fipeAuto: true,
                fipeTentadaEm: new Date(),
                // Ano descoberto pelo chassi: guarda no lote.
                ...(!l.anoModelo && v.anoModelo < 3000 ? { anoModelo: v.anoModelo } : {}),
              }
            : {
                fipeTentadaEm: new Date(),
                // O valor que o sistema tinha achado não se confirma mais: melhor sem FIPE do que com a de outro carro.
                ...(l.fipeAuto ? { fipeValor: null, fipeMinimo: null, fipeMaximo: null, fipeCodigo: null, fipeModelo: null, fipeReferencia: null, fipeAuto: false } : {}),
              },
        )
        .where(eq(lotes.id, l.id));
      if (v) achados++;
    } catch (e) {
      if (e instanceof SemOrcamentoFipe || /limite/i.test((e as Error).message)) break;
    }
  }
  limitarConsultasFipe(Infinity);
  if (pendentes.length) log(`FIPE: ${achados} de ${pendentes.length} lotes encontrados`);
  return achados;
}

/** Começo do mês atual em São Paulo: a FIPE publica uma tabela nova todo mês. */
export function inicioDoMes(agora = new Date()): Date {
  const [a, m] = agora.toLocaleDateString("en-CA", { timeZone: "America/Sao_Paulo" }).split("-");
  return new Date(`${a}-${m}-01T00:00:00-03:00`);
}

function cacheNoBanco(db: DB) {
  return {
    async ler(chave: string) {
      const [r] = await db.select().from(fipeCache).where(eq(fipeCache.chave, chave));
      if (!r) return undefined;
      // Valores mudam todo mês; listas de modelos/anos, raramente.
      const vale = /\/anos\/[^/]+$/.test(chave)
        ? r.atualizadoEm >= inicioDoMes()
        : Date.now() - r.atualizadoEm.getTime() < 60 * 24 * HORA;
      return vale ? r.dados : undefined;
    },
    async gravar(chave: string, dados: unknown) {
      await db
        .insert(fipeCache)
        .values({ chave, dados, atualizadoEm: new Date() })
        .onConflictDoUpdate({ target: fipeCache.chave, set: { dados, atualizadoEm: new Date() } });
    },
  };
}

/** Consulta no e-SAJ os processos de lotes abertos ainda não consultados (ou com mais de 1 dia). */
async function completarProcessos(db: DB, limite: number, fim: number, log: (s: string) => void) {
  const rows = await db
    .selectDistinct({ numero: lotes.processo, consultado: processos.consultadoEm })
    .from(lotes)
    .leftJoin(processos, eq(lotes.processo, processos.numero))
    .where(and(isNotNull(lotes.processo), eq(lotes.situacao, "aberto")));
  const dia = Date.now() - 24 * HORA;
  const fila = rows
    .filter((r) => r.numero && ehTJSP(r.numero) && (!r.consultado || r.consultado.getTime() < dia))
    .sort((a, b) => (a.consultado?.getTime() ?? 0) - (b.consultado?.getTime() ?? 0))
    .slice(0, limite);
  let n = 0;
  for (const r of fila) {
    if (Date.now() > fim) break;
    try {
      await atualizarProcesso(r.numero!);
      n++;
    } catch {
      /* tenta na próxima varredura */
    }
    await new Promise((ok) => setTimeout(ok, 1500));
  }
  if (fila.length) log(`e-SAJ: ${n} processos consultados`);
  return n;
}

/** Últimas coletas de cada fonte, para a tela de status. */
export async function ultimasColetas(limite = 40) {
  const db = await getDb();
  return db.select().from(coletas).orderBy(desc(coletas.inicio)).limit(limite);
}

/** A busca mais recente de cada fonte. */
export async function ultimaPorFonte() {
  const db = await getDb();
  return db.selectDistinctOn([coletas.fonte]).from(coletas).orderBy(coletas.fonte, desc(coletas.inicio));
}

export async function contarLotesPorFonte() {
  const db = await getDb();
  const rows = await db
    .select({ fonte: lotes.fonte, total: sql<number>`count(*)::int` })
    .from(lotes)
    .where(inArray(lotes.situacao, ["aberto"]))
    .groupBy(lotes.fonte);
  return Object.fromEntries(rows.map((r) => [r.fonte ?? "manual", r.total]));
}
