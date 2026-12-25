import "server-only";
import { eq, inArray, lt } from "drizzle-orm";
import { generateVAPIDKeys, sendNotification } from "web-push";
import { carregarLotes } from "@/lib/dados";
import { getDb, type DB } from "@/lib/db";
import { avisosAparelhos, avisosEnviados, segredos } from "@/lib/db/schema";
import { avisosDeAgora, type Aviso } from "./regras";

const CHAVES = "avisos-vapid";
type Vapid = { publicKey: string; privateKey: string };
type Aparelho = typeof avisosAparelhos.$inferSelect;

/** Par de chaves que identifica o Radar nos serviços de aviso. Criado no primeiro uso. */
async function vapid(db: DB): Promise<Vapid> {
  const ler = async () => (await db.select().from(segredos).where(eq(segredos.nome, CHAVES)))[0];
  let s = await ler();
  if (!s) {
    await db.insert(segredos).values({ nome: CHAVES, valor: JSON.stringify(generateVAPIDKeys()) }).onConflictDoNothing();
    s = await ler();
  }
  return JSON.parse(s.valor) as Vapid;
}

export async function chavePublicaDosAvisos(): Promise<string> {
  return (await vapid(await getDb())).publicKey;
}

/** Manda para os aparelhos e devolve quantos receberam. Aparelho que não existe mais sai da lista. */
export async function mandar(db: DB, aparelhos: Aparelho[], aviso: Omit<Aviso, "chaves">): Promise<number> {
  const site = `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL ?? "radar-leilao-iota.vercel.app"}`;
  const vapidDetails = { subject: site, ...(await vapid(db)) };
  const r = await Promise.all(
    aparelhos.map(async (a) => {
      try {
        await sendNotification({ endpoint: a.endpoint, keys: { p256dh: a.p256dh, auth: a.auth } }, JSON.stringify(aviso), { vapidDetails, TTL: 3600, urgency: "high", timeout: 10_000 });
        return true;
      } catch (e) {
        const status = (e as { statusCode?: number }).statusCode;
        if (status === 404 || status === 410) await db.delete(avisosAparelhos).where(eq(avisosAparelhos.endpoint, a.endpoint));
        else console.error("[avisos]", status ?? (e as Error).message);
        return false;
      }
    }),
  );
  return r.filter(Boolean).length;
}

/** Roda a cada meia hora (vercel.json): vê o que há para avisar e manda o que ainda não foi. */
export async function rodarAvisos(): Promise<{ aparelhos: number; avisos: number }> {
  const db = await getDb();
  const aparelhos = await db.select().from(avisosAparelhos);
  if (!aparelhos.length) return { aparelhos: 0, avisos: 0 };
  const mandados = new Set((await db.select({ chave: avisosEnviados.chave }).from(avisosEnviados)).map((x) => x.chave));
  const itens = [];
  for (const tipo of ["judicial", "extrajudicial", "direta"] as const) itens.push(...(await carregarLotes(tipo)).itens);

  let avisos = 0;
  for (const a of avisosDeAgora(itens, mandados)) {
    // Marca antes de mandar: se duas rodadas se cruzarem, só uma manda.
    const minhas = await db.insert(avisosEnviados).values(a.chaves.map((chave) => ({ chave }))).onConflictDoNothing().returning();
    if (!minhas.length) continue;
    if (await mandar(db, aparelhos, { titulo: a.titulo, texto: a.texto, url: a.url })) avisos++;
    // Ninguém recebeu: libera para a próxima rodada tentar de novo.
    else await db.delete(avisosEnviados).where(inArray(avisosEnviados.chave, minhas.map((m) => m.chave)));
  }
  await db.delete(avisosEnviados).where(lt(avisosEnviados.enviadoEm, new Date(Date.now() - 180 * 86_400_000)));
  return { aparelhos: aparelhos.length, avisos };
}
