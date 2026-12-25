"use client";

/** Exclui o carro, com confirmação que diz o nome dele. */
export function BotaoExcluir({ acao, nome }: { acao: () => Promise<void>; nome: string }) {
  return (
    <form
      action={acao}
      onSubmit={(e) => {
        if (!window.confirm(`Excluir ${nome} do Radar? As suas anotações também somem e não dá para desfazer.`)) e.preventDefault();
      }}
      className="mt-6 border-t border-slate-200 pt-4"
    >
      <button className="min-h-11 font-semibold text-ruim underline underline-offset-4">Excluir este carro</button>
    </form>
  );
}
