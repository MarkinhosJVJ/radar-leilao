import type { Metadata } from "next";
import { connection } from "next/server";
import { CardLote } from "@/components/CardLote";
import { carregarLotes } from "@/lib/dados";
import { separarFavoritos, type LoteComRaioX } from "@/lib/filtros";

export const metadata: Metadata = { title: "Favoritos · Radar 2ª Praça" };

/** Carros marcados com a estrela, de todas as abas, inclusive os que já encerraram. */
export default async function Favoritos() {
  await connection();
  const { itens } = await carregarLotes("favoritos");
  const { abertos, encerrados } = separarFavoritos(itens);

  return (
    <div className="space-y-6">
      <section>
        <h1 className="text-2xl font-bold tracking-tight">Favoritos</h1>
        <p className="text-sm text-slate-600">Os carros que você marcou, judiciais e de banco ou frota. Os que encerram antes vêm primeiro.</p>
      </section>
      {!itens.length && (
        <section className="cartao p-10 text-center">
          <p className="text-lg font-semibold">Nenhum favorito ainda</p>
          <p className="mx-auto mt-1 max-w-md text-sm text-slate-600">Toque na estrela ☆ na foto de um carro e ele aparece aqui.</p>
        </section>
      )}
      <Lista titulo="Abertos" itens={abertos} />
      <Lista titulo="Já encerrados" itens={encerrados} />
    </div>
  );
}

function Lista({ titulo, itens }: { titulo: string; itens: LoteComRaioX[] }) {
  if (!itens.length) return null;
  return (
    <section className="space-y-3">
      <h2 className="font-semibold">
        {titulo} <span className="font-normal text-slate-500">({itens.length})</span>
      </h2>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {itens.map((i) => (
          <CardLote key={i.lote.id} item={i} />
        ))}
      </div>
    </section>
  );
}
