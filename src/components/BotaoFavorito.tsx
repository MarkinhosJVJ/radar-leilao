"use client";
import { useOptimistic, useState, useTransition } from "react";
import { marcarFavorito } from "@/app/acoes";

/** Estrela que põe ou tira o carro dos favoritos. Muda na hora e volta atrás se não conseguir salvar. */
export function BotaoFavorito({ id, favorito, titulo, className = "" }: { id: number; favorito: boolean; titulo: string; className?: string }) {
  const [on, setOn] = useOptimistic(favorito);
  const [erro, setErro] = useState(false);
  const [, iniciar] = useTransition();
  const clicar = () =>
    iniciar(async () => {
      setErro(false);
      setOn(!on);
      try {
        await marcarFavorito(id, !on);
      } catch {
        setErro(true);
      }
    });
  const dica = erro ? "Não salvou. Clique para tentar de novo" : on ? "Tirar dos favoritos" : "Favoritar";
  return (
    <button
      type="button"
      onClick={clicar}
      aria-pressed={on}
      aria-label={`Favoritar ${titulo}`}
      title={dica}
      className={`grid size-11 shrink-0 place-items-center rounded-full border bg-white text-2xl leading-none shadow-sm transition hover:scale-105 ${
        on ? "border-amber-400 text-amber-500" : "border-slate-300 text-slate-500 hover:text-amber-500"
      } ${className}`}
    >
      <span aria-hidden>{on ? "★" : "☆"}</span>
      {erro && (
        <span role="alert" className="absolute right-0 top-full z-10 mt-1 whitespace-nowrap rounded bg-ruim px-2 py-1 text-xs font-medium text-white">
          Não salvou, tente de novo
        </span>
      )}
    </button>
  );
}
