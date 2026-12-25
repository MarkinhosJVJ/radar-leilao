"use client";
import { useState } from "react";
import { Icone } from "./Icone";

/** Foto do carro; se o site do leiloeiro bloquear, tenta a próxima e, no fim, avisa em vez de deixar um buraco. */
export function FotoCarro({ fotos, alt, className = "", prioridade }: { fotos: string[]; alt: string; className?: string; prioridade?: boolean }) {
  const [i, setI] = useState(0);
  const url = fotos[i];
  if (!url)
    return (
      <div className={`grid place-items-center bg-slate-200 text-slate-600 ${className}`}>
        <div className="flex flex-col items-center gap-1 px-2 text-center">
          <Icone nome="camera" className="size-6" />
          <span className="text-xs font-medium leading-tight">{fotos.length ? "Foto só no site do leiloeiro" : "Leiloeiro não publicou foto"}</span>
        </div>
      </div>
    );
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      key={url}
      src={url}
      alt={alt}
      loading={prioridade ? "eager" : "lazy"}
      decoding="async"
      referrerPolicy="no-referrer"
      className={`bg-slate-200 object-cover ${className}`}
      onError={() => setI(i + 1)}
      // A imagem pode falhar antes de a página ficar interativa.
      ref={(el) => {
        if (el?.complete && el.naturalWidth === 0) setI((x) => (fotos[x] === url ? x + 1 : x));
      }}
    />
  );
}
