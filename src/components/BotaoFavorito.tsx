"use client";
import { useOptimistic, useState, useTransition } from "react";
import { marcarFavorito } from "@/app/acoes";
import { Icone } from "./Icone";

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
  return (
    <button
      type="button"
      onClick={clicar}
      aria-pressed={on}
      aria-label={`Favoritar ${titulo}`}
      title={erro ? "Não salvou. Clique para tentar de novo" : on ? "Tirar dos favoritos" : "Favoritar"}
      className={`z-10 grid size-11 shrink-0 place-items-center rounded-full bg-white ${on ? "text-faixa-escura" : "text-slate-600 hover:text-asfalto"} ${className}`}
    >
      <Icone nome="estrela" className="size-6" cheio={on} />
      {erro && (
        <span role="alert" className="absolute right-0 top-full z-10 mt-1 whitespace-nowrap rounded bg-ruim px-2 py-1 text-xs font-medium text-white">
          Não salvou, tente de novo
        </span>
      )}
    </button>
  );
}
