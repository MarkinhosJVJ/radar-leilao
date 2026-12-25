"use client";
import { useState } from "react";
import { FotoCarro } from "./FotoCarro";

/** Foto grande com miniaturas: tocar numa miniatura troca a foto. */
export function Galeria({ fotos, titulo }: { fotos: string[]; titulo: string }) {
  const [boas, setBoas] = useState(fotos);
  const [atual, setAtual] = useState<string | null>(null);
  const ordem = atual ? [atual, ...boas.filter((f) => f !== atual)] : boas;
  return (
    <div className="flex flex-col bg-slate-200">
      <FotoCarro key={ordem[0]} fotos={ordem} alt={titulo} prioridade className="aspect-[4/3] w-full md:min-h-72 md:flex-1" />
      {boas.length > 1 && (
        <ul className="flex gap-1.5 overflow-x-auto bg-white p-2">
          {boas.map((f, i) => (
            <li key={f} className="shrink-0">
              <button
                type="button"
                onClick={() => setAtual(f)}
                aria-label={`Ver foto ${i + 1} de ${boas.length}`}
                aria-pressed={f === (atual ?? boas[0])}
                className={`block overflow-hidden rounded border-2 ${f === (atual ?? boas[0]) ? "border-marca" : "border-transparent"}`}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={f} alt="" loading="lazy" referrerPolicy="no-referrer" className="h-14 w-20 object-cover" onError={() => setBoas((b) => b.filter((x) => x !== f))} />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
