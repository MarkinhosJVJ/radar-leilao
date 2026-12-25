import type { Metadata } from "next";
import Link from "next/link";
import { GradeLotes, Vazio } from "@/components/GradeLotes";
import { carregarLotes } from "@/lib/dados";
import { separarFavoritos, type LoteComRaioX } from "@/lib/filtros";
import { exigirSessao } from "@/lib/seguranca/sessao";

export const metadata: Metadata = { title: "Favoritos" };

/** Carros marcados com a estrela, de todas as abas, inclusive os que já encerraram. */
export default async function Favoritos() {
  await exigirSessao();
  const { itens, cfg } = await carregarLotes("favoritos");
  const { abertos, encerrados } = separarFavoritos(itens);
  const lista = (titulo: string, l: LoteComRaioX[]) =>
    l.length > 0 && (
      <section className="space-y-3">
        <h2 className="font-titulo text-xl font-bold">{titulo} ({l.length})</h2>
        <GradeLotes itens={l} descontoMinimo={cfg.descontoMinimoPct} />
      </section>
    );

  return (
    <div className="space-y-6">
      <section>
        <h1 className="titulo">Favoritos</h1>
        <p className="text-slate-600">Os que encerram antes vêm primeiro.</p>
        <Link href="/config#avisos" className="elo inline-flex min-h-11 items-center">Receber aviso antes de cada leilão</Link>
      </section>
      {!itens.length && <Vazio titulo="Nenhum favorito ainda">Toque na estrela de um carro e ele aparece aqui.</Vazio>}
      {lista("Abertos", abertos)}
      {lista("Já encerrados", encerrados)}
    </div>
  );
}
