import { connection } from "next/server";
import { FormTexto, FormUrl } from "@/components/FormsImportar";
import { listarLeiloeiros } from "@/lib/dados";

export default async function Importar() {
  await connection();
  const leiloeiros = (await listarLeiloeiros()).filter((l) => l.site);
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Adicionar lote</h1>
        <p className="text-sm text-slate-600">
          Achou um carro num leiloeiro? Traga ele para cá e o raio-X sai na hora: processo no e-SAJ, custo total,
          parcelamento, riscos e veredito.
        </p>
      </div>
      <div className="grid gap-6 lg:grid-cols-2">
        <section className="cartao space-y-4 p-5">
          <h2 className="font-semibold">1. Pelo link</h2>
          <FormUrl />
          <p className="text-xs text-slate-500">
            Se o site do leiloeiro bloquear a leitura automática, use a opção 2 copiando o texto da página.
          </p>
        </section>
        <section className="cartao space-y-4 p-5">
          <h2 className="font-semibold">2. Colando o texto</h2>
          <FormTexto />
        </section>
      </div>
      <section className="cartao p-5">
        <h2 className="font-semibold">Onde procurar: leiloeiros com leilões judiciais do TJSP</h2>
        <p className="mb-3 text-xs text-slate-500">
          Sempre confira se o site é o oficial na{" "}
          <a className="underline" href="https://www.tjsp.jus.br/auxiliaresjustica/auxiliarjustica/consultapublica" target="_blank">
            consulta pública do TJSP
          </a>
          . Golpistas copiam sites de leiloeiros com endereços parecidos.
        </p>
        <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {leiloeiros.map((l) => (
            <li key={l.id}>
              <a href={l.site} target="_blank" className="flex items-center justify-between rounded-lg border border-slate-200 px-3 py-2 text-sm hover:bg-slate-50">
                <span className="font-medium">{l.nome}</span>
                <span className="text-xs text-slate-500">{l.conector ? "automático" : "abrir ↗"}</span>
              </a>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
