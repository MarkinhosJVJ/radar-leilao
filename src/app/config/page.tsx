import { connection } from "next/server";
import { FormConfig } from "@/components/FormConfig";
import { getConfig } from "@/lib/dados";

export default async function Config() {
  await connection();
  const cfg = await getConfig();
  return (
    <div className="max-w-3xl space-y-4">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Configurações</h1>
        <p className="text-sm text-slate-600">Esses números entram em todos os raio-X. Ajuste ao seu caso.</p>
      </div>
      <FormConfig cfg={cfg} />
    </div>
  );
}
