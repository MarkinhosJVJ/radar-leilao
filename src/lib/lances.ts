import "server-only";
import { and, asc, eq, isNotNull, lt, ne, sql } from "drizzle-orm";
import type { DB } from "@/lib/db";
import { lances, lotes, type Lote } from "@/lib/db/schema";
import { resumirParecidos, type Fechado } from "@/lib/lances-resumo";

/** Anota os lances que mudaram desde a última busca. Uma consulta só, para todos os lotes. */
export async function registrarLances(db: DB) {
  await db.execute(sql`
    insert into lances (lote_id, valor, data_leilao)
    select l.id, l.lance_atual, coalesce(l.data_2a_praca, l.data_1a_praca)
    from lotes l
    where l.lance_atual > 0 and l.tipo <> 'direta'
      and not exists (
        select 1 from lances x
        where x.lote_id = l.id and x.valor = l.lance_atual
          and x.data_leilao is not distinct from coalesce(l.data_2a_praca, l.data_1a_praca)
      )`);
}

/**
 * Leilão que acabou há mais de 12 horas sai de "aberto" e fica "encerrado" (o último lance visto fica no
 * histórico). Se o carro voltar com data nova, volta a "aberto". Arrematado, perdido, cancelado: não mexe.
 */
export async function atualizarEncerrados(db: DB) {
  await db.execute(sql`
    update lotes set situacao = 'encerrado', atualizado_em = now()
    where situacao = 'aberto' and coalesce(data_2a_praca, data_1a_praca) < now() - interval '12 hours'`);
  await db.execute(sql`
    update lotes set situacao = 'aberto', atualizado_em = now()
    where situacao = 'encerrado' and coalesce(data_2a_praca, data_1a_praca) > now()`);
}

/** Lances vistos neste carro e o último lance dos parecidos (mesma marca e modelo) que já encerraram. */
export async function historicoDeLances(db: DB, lote: Lote, agora = new Date()) {
  const deste = await db.select({ valor: lances.valor, vistoEm: lances.vistoEm }).from(lances).where(eq(lances.loteId, lote.id)).orderBy(asc(lances.vistoEm));
  const modelo = lote.modelo?.trim().split(/\s+/)[0];
  if (!lote.marca || !modelo) return { deste, parecidos: null };
  const linhas: Fechado[] = await db
    .select({
      loteId: lances.loteId,
      valor: lances.valor,
      dataLeilao: lances.dataLeilao,
      fipe: lotes.fipeValor,
      final: sql<number | null>`(${lotes.ajustes}->>'precoFinal')::float8`,
    })
    .from(lances)
    .innerJoin(lotes, eq(lances.loteId, lotes.id))
    .where(
      and(
        ne(lances.loteId, lote.id),
        isNotNull(lances.dataLeilao),
        lt(lances.dataLeilao, agora),
        eq(lotes.tipo, lote.tipo),
        sql`lower(${lotes.marca}) = ${lote.marca.toLowerCase()}`,
        sql`lower(split_part(trim(${lotes.modelo}), ' ', 1)) = ${modelo.toLowerCase()}`,
      ),
    );
  return { deste, parecidos: resumirParecidos(linhas) };
}
