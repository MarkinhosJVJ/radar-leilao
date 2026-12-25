import "server-only";
import {
  generateAuthenticationOptions,
  generateRegistrationOptions,
  verifyAuthenticationResponse,
  verifyRegistrationResponse,
  type AuthenticationResponseJSON,
  type RegistrationResponseJSON,
} from "@simplewebauthn/server";
import { and, eq, gt, isNull, lt } from "drizzle-orm";
import { cookies, headers } from "next/headers";
import { getDb } from "@/lib/db";
import { convites, desafios, passkeys } from "@/lib/db/schema";
import { hashDe, novoCodigo } from "./codigo";

/**
 * Entrada com o rosto, a digital ou o PIN do aparelho (passkey / WebAuthn).
 * O reconhecimento acontece dentro do aparelho; aqui só chega uma assinatura, conferida com a chave pública.
 */
const COOKIE_DESAFIO = "radar_desafio";
const MINUTOS = 5;
const NOME = "Radar 2ª Praça";

/** Endereço em que as passkeys valem: o do site publicado, ou localhost no desenvolvimento. */
async function site(): Promise<{ rpID: string; origem: string }> {
  const fixo = process.env.PASSKEY_HOST ?? process.env.VERCEL_PROJECT_PRODUCTION_URL;
  if (fixo) return { rpID: fixo, origem: `https://${fixo}` };
  const host = (await headers()).get("host") ?? "";
  if (!/^localhost(:\d+)?$/.test(host)) throw new Error("Abra pelo endereço oficial do site.");
  return { rpID: "localhost", origem: `http://${host}` };
}

async function guardarDesafio(tipo: "cadastro" | "entrada", desafio: string, conviteHash: string | null) {
  const db = await getDb();
  await db.delete(desafios).where(lt(desafios.expiraEm, new Date()));
  const codigo = novoCodigo();
  const expiraEm = new Date(Date.now() + MINUTOS * 60_000);
  await db.insert(desafios).values({ hash: hashDe(codigo), desafio, tipo, conviteHash, expiraEm });
  (await cookies()).set(COOKIE_DESAFIO, codigo, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    path: "/",
    expires: expiraEm,
  });
}

/** Pega o desafio deste navegador e o apaga: cada um vale uma vez. */
async function usarDesafio(tipo: "cadastro" | "entrada") {
  const jar = await cookies();
  const codigo = jar.get(COOKIE_DESAFIO)?.value;
  jar.delete(COOKIE_DESAFIO);
  if (!codigo) return null;
  const db = await getDb();
  const [d] = await db
    .delete(desafios)
    .where(and(eq(desafios.hash, hashDe(codigo)), eq(desafios.tipo, tipo)))
    .returning();
  return d && d.expiraEm > new Date() ? d : null;
}

const conviteAberto = (hash: string) => and(eq(convites.hash, hash), isNull(convites.usadoEm), gt(convites.expiraEm, new Date()));

/** Link de uso único para cadastrar outro aparelho. */
export async function criarConvite(horas = 24): Promise<string> {
  const db = await getDb();
  const codigo = novoCodigo();
  await db.insert(convites).values({ hash: hashDe(codigo), expiraEm: new Date(Date.now() + horas * 3_600_000) });
  return codigo;
}

/** Só cadastra quem tem um convite válido ou já está dentro. */
export async function opcoesDeCadastro(convite: string | null, jaEntrou: boolean) {
  const db = await getDb();
  const conviteHash = !jaEntrou && convite ? hashDe(convite) : null;
  if (!jaEntrou) {
    const [c] = conviteHash ? await db.select().from(convites).where(conviteAberto(conviteHash)) : [];
    if (!c) return null;
  }
  const { rpID } = await site();
  const jaTem = await db.select({ id: passkeys.id, transportes: passkeys.transportes }).from(passkeys);
  const op = await generateRegistrationOptions({
    rpName: NOME,
    rpID,
    userName: "Meu Radar",
    userDisplayName: "Meu Radar",
    // O mesmo dono em todos os aparelhos.
    userID: new TextEncoder().encode("dono-do-radar"),
    attestationType: "none",
    excludeCredentials: jaTem.map((p) => ({ id: p.id, transports: p.transportes })),
    authenticatorSelection: { residentKey: "required", userVerification: "required" },
    preferredAuthenticatorType: "localDevice",
  });
  await guardarDesafio("cadastro", op.challenge, conviteHash);
  return op;
}

/** Confere o cadastro e devolve o id da passkey, ou null. `jaEntrou` é conferido de novo por quem chama. */
export async function concluirCadastro(resposta: RegistrationResponseJSON, nome: string, jaEntrou: boolean): Promise<string | null> {
  const d = await usarDesafio("cadastro");
  if (!d || (!d.conviteHash && !jaEntrou)) return null;
  const { rpID, origem } = await site();
  const v = await verifyRegistrationResponse({
    response: resposta,
    expectedChallenge: d.desafio,
    expectedOrigin: origem,
    expectedRPID: rpID,
    requireUserVerification: true,
  });
  if (!v.verified) return null;
  const { credential } = v.registrationInfo;
  const db = await getDb();
  return db.transaction(async (tx) => {
    if (d.conviteHash) {
      const [c] = await tx.update(convites).set({ usadoEm: new Date() }).where(conviteAberto(d.conviteHash)).returning();
      if (!c) return null;
    }
    await tx.insert(passkeys).values({
      id: credential.id,
      chavePublica: Buffer.from(credential.publicKey).toString("base64url"),
      contador: credential.counter,
      transportes: credential.transports ?? [],
      nome: nome.trim().slice(0, 60) || "Aparelho",
      usadoEm: new Date(),
    });
    return credential.id;
  });
}

export async function opcoesDeEntrada() {
  const { rpID } = await site();
  const op = await generateAuthenticationOptions({ rpID, userVerification: "required" });
  await guardarDesafio("entrada", op.challenge, null);
  return op;
}

/** Confere a assinatura do aparelho e devolve o id da passkey, ou null. */
export async function concluirEntrada(resposta: AuthenticationResponseJSON): Promise<string | null> {
  const d = await usarDesafio("entrada");
  if (!d || typeof resposta?.id !== "string") return null;
  const db = await getDb();
  const [p] = await db.select().from(passkeys).where(eq(passkeys.id, resposta.id));
  if (!p) return null;
  const { rpID, origem } = await site();
  const v = await verifyAuthenticationResponse({
    response: resposta,
    expectedChallenge: d.desafio,
    expectedOrigin: origem,
    expectedRPID: rpID,
    requireUserVerification: true,
    credential: {
      id: p.id,
      publicKey: new Uint8Array(Buffer.from(p.chavePublica, "base64url")),
      counter: p.contador,
      transports: p.transportes,
    },
  });
  if (!v.verified) return null;
  await db.update(passkeys).set({ contador: v.authenticationInfo.newCounter, usadoEm: new Date() }).where(eq(passkeys.id, p.id));
  return p.id;
}
