"use server";
import { and, eq } from "drizzle-orm";
import { enderecoDeAvisoValido } from "@/lib/avisos/regras";
import { mandar } from "@/lib/avisos/enviar";
import { getDb } from "@/lib/db";
import { avisosAparelhos } from "@/lib/db/schema";
import { exigirSessao } from "@/lib/seguranca/sessao";

const chave = (v: unknown, max: number) => typeof v === "string" && v.length <= max && /^[\w-]+=*$/.test(v);

export async function ligarAvisos(i: { endpoint: string; p256dh: string; auth: string }) {
  const { aparelhoId } = await exigirSessao();
  if (!enderecoDeAvisoValido(i?.endpoint) || !chave(i.p256dh, 200) || !chave(i.auth, 60)) throw new Error("Este navegador não é compatível com os avisos.");
  const db = await getDb();
  const dados = { p256dh: i.p256dh, auth: i.auth, passkeyId: aparelhoId };
  await db.insert(avisosAparelhos).values({ endpoint: i.endpoint, ...dados }).onConflictDoUpdate({ target: avisosAparelhos.endpoint, set: dados });
}

export async function desligarAvisos(endpoint: string) {
  await exigirSessao();
  const db = await getDb();
  await db.delete(avisosAparelhos).where(eq(avisosAparelhos.endpoint, String(endpoint)));
}

export async function testarAviso(endpoint: string): Promise<boolean> {
  const { aparelhoId } = await exigirSessao();
  const db = await getDb();
  const aparelhos = await db.select().from(avisosAparelhos).where(and(eq(avisosAparelhos.endpoint, String(endpoint)), eq(avisosAparelhos.passkeyId, aparelhoId)));
  return (await mandar(db, aparelhos, { titulo: "Avisos ligados", texto: "É assim que o Radar vai avisar você.", url: "/favoritos" })) > 0;
}
