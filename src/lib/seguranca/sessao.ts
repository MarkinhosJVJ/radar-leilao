import "server-only";
import { and, eq, gt } from "drizzle-orm";
import { cookies } from "next/headers";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { cache } from "react";
import { getDb } from "@/lib/db";
import { passkeys, segredos, sessoes } from "@/lib/db/schema";
import { hashDe, iguais, novoCodigo } from "./codigo";
import { COOKIE_SESSAO } from "./cookie";

const DIAS = 30;

/** Quem está usando agora (o aparelho), ou null. Uma consulta por página, mesmo com vários usos. */
export const sessaoAtual = cache(async (): Promise<{ aparelhoId: string; aparelho: string } | null> => {
  await connection();
  const codigo = (await cookies()).get(COOKIE_SESSAO)?.value;
  if (!codigo) return null;
  const db = await getDb();
  const [s] = await db
    .select({ aparelhoId: passkeys.id, aparelho: passkeys.nome })
    .from(sessoes)
    .innerJoin(passkeys, eq(sessoes.passkeyId, passkeys.id))
    .where(and(eq(sessoes.hash, hashDe(codigo)), gt(sessoes.expiraEm, new Date())));
  return s ?? null;
});

/** Porta de entrada de toda página e de toda ação: sem sessão válida, vai para a tela de entrar. */
export async function exigirSessao() {
  const s = await sessaoAtual();
  if (!s) redirect("/entrar");
  return s;
}

export async function abrirSessao(passkeyId: string) {
  const db = await getDb();
  const codigo = novoCodigo();
  const expiraEm = new Date(Date.now() + DIAS * 86_400_000);
  await db.insert(sessoes).values({ hash: hashDe(codigo), passkeyId, expiraEm });
  (await cookies()).set(COOKIE_SESSAO, codigo, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    expires: expiraEm,
  });
}

export async function fecharSessao() {
  const jar = await cookies();
  const codigo = jar.get(COOKIE_SESSAO)?.value;
  if (codigo) {
    const db = await getDb();
    await db.delete(sessoes).where(eq(sessoes.hash, hashDe(codigo)));
  }
  jar.delete(COOKIE_SESSAO);
}

const ENVIO = "envio-navegador";

/** Chave de quem envia carros pelo navegador (tarefa do Chrome e botão do Leilão VIP). Criada no primeiro uso. */
export async function chaveDeEnvio(): Promise<string> {
  const db = await getDb();
  await db.insert(segredos).values({ nome: ENVIO, valor: novoCodigo() }).onConflictDoNothing();
  const [s] = await db.select().from(segredos).where(eq(segredos.nome, ENVIO));
  return s.valor;
}

export async function chaveDeEnvioValida(chave: unknown): Promise<boolean> {
  return typeof chave === "string" && chave.length > 20 && iguais(chave, await chaveDeEnvio());
}
