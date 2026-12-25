import type { Metadata } from "next";
import { exigirSessao } from "@/lib/seguranca/sessao";
import { FormTexto, FormUrl } from "@/components/FormsImportar";
import { listarLeiloeiros } from "@/lib/dados";

export const metadata: Metadata = { title: "Adicionar carro" };

export default async function Importar() {
  await exigirSessao();
  const leiloeiros = (await listarLeiloeiros()).filter((l) => l.site);
  return (
    <div className="space-y-6">
      <div>
        <h1 className="titulo">Adicionar carro</h1>
        <p className="max-w-2xl text-slate-600">
          Achou um carro que não está no Radar? Traga para cá e veja processo, custo total e riscos.
        </p>
      </div>
      <div className="grid gap-6 lg:grid-cols-2">
        <section className="cartao space-y-4 p-5">
          <h2 className="font-titulo text-xl font-bold">Pelo link</h2>
          <FormUrl />
          <p className="text-sm text-slate-600">
            Se o site do leiloeiro bloquear a leitura automática, copie o texto da página e cole ao lado.
          </p>
        </section>
        <section className="cartao space-y-4 p-5">
          <h2 className="font-titulo text-xl font-bold">Colando o texto</h2>
          <FormTexto />
        </section>
      </div>
      <section className="cartao p-5">
        <h2 className="font-titulo text-xl font-bold">Leiloeiros com leilão judicial em SP</h2>
        <p className="mb-3 text-sm text-slate-600">
          Sempre confira se o site é o oficial na{" "}
          <a className="elo" href="https://www.tjsp.jus.br/auxiliaresjustica/auxiliarjustica/consultapublica" target="_blank">
            consulta pública do TJSP
          </a>
          . Golpistas copiam sites de leiloeiros com endereços parecidos.
        </p>
        <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {leiloeiros.map((l) => (
            <li key={l.id}>
              <a href={l.site} target="_blank" rel="noopener noreferrer" className="flex min-h-11 items-center justify-between gap-2 rounded-md border border-slate-300 px-3 hover:border-asfalto">
                <span className="font-medium">{l.nome}</span>
                <span className="text-sm text-slate-600">{l.conector ? "busca automática" : ""}</span>
              </a>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
