"use server";

import { eq, ne, and } from "drizzle-orm";
import type { AuthenticationResponseJSON, RegistrationResponseJSON } from "@simplewebauthn/server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getDb } from "@/lib/db";
import { passkeys } from "@/lib/db/schema";
import { concluirCadastro, concluirEntrada, criarConvite, opcoesDeCadastro, opcoesDeEntrada } from "@/lib/seguranca/passkey";
import { abrirSessao, exigirSessao, fecharSessao, sessaoAtual } from "@/lib/seguranca/sessao";

type Resposta = { ok: true } | { erro: string };

export async function comecarEntrada() {
  return opcoesDeEntrada();
}

export async function entrar(resposta: AuthenticationResponseJSON): Promise<Resposta> {
  const id = await concluirEntrada(resposta).catch((e) => {
    console.error("[entrar]", (e as Error).message);
    return null;
  });
  if (!id) return { erro: "Este aparelho não está cadastrado ou o pedido expirou. Tente de novo." };
  await abrirSessao(id);
  return { ok: true };
}

export async function comecarCadastro(convite: string | null) {
  const op = await opcoesDeCadastro(typeof convite === "string" ? convite : null, !!(await sessaoAtual()));
  return op ?? { erro: "Este link já foi usado ou venceu. Peça um novo." };
}

export async function cadastrar(resposta: RegistrationResponseJSON, nome: string): Promise<Resposta> {
  const dentro = !!(await sessaoAtual());
  const id = await concluirCadastro(resposta, String(nome ?? ""), dentro).catch((e) => {
    console.error("[cadastrar]", (e as Error).message);
    return null;
  });
  if (!id) return { erro: "Não consegui cadastrar este aparelho. Abra o link de novo e repita." };
  if (!dentro) await abrirSessao(id);
  revalidatePath("/config");
  return { ok: true };
}

export async function sair() {
  await fecharSessao();
  redirect("/entrar");
}

/** Link de uso único (24 h) para cadastrar outro aparelho. */
export async function convidarAparelho(): Promise<string> {
  await exigirSessao();
  return criarConvite(24);
}

/** Tira o acesso de um aparelho e fecha as sessões dele. O que está em uso não pode ser removido. */
export async function removerAparelho(id: string) {
  const { aparelhoId } = await exigirSessao();
  const db = await getDb();
  await db.delete(passkeys).where(and(eq(passkeys.id, id), ne(passkeys.id, aparelhoId)));
  revalidatePath("/config");
}
