import type { Metadata } from "next";
import { desc } from "drizzle-orm";
import { FormConfig } from "@/components/FormConfig";
import { getConfig } from "@/lib/dados";
import { getDb } from "@/lib/db";
import { passkeys } from "@/lib/db/schema";
import { dataBR } from "@/lib/formato";
import { exigirSessao } from "@/lib/seguranca/sessao";
import { Acesso } from "./Acesso";

export const metadata: Metadata = { title: "Ajustes" };

export default async function Config() {
  const { aparelhoId } = await exigirSessao();
  const db = await getDb();
  const [cfg, aparelhos] = await Promise.all([
    getConfig(),
    db.select({ id: passkeys.id, nome: passkeys.nome, usadoEm: passkeys.usadoEm, criadoEm: passkeys.criadoEm }).from(passkeys).orderBy(desc(passkeys.criadoEm)),
  ]);
  return (
    <div className="max-w-3xl space-y-5">
      <div>
        <h1 className="titulo">Ajustes</h1>
        <p className="text-slate-600">Estes números entram na conta de todos os carros.</p>
      </div>
      <FormConfig cfg={cfg} />
      <Acesso aparelhos={aparelhos.map((a) => ({ id: a.id, nome: a.nome, usado: dataBR(a.usadoEm ?? a.criadoEm, true), atual: a.id === aparelhoId }))} />
    </div>
  );
}
