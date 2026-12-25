import Link from "next/link";
import type { LoteComRaioX } from "@/lib/dados";
import { CardLote } from "./CardLote";

export const POR_VEZ = 24;

/** Quantos carros mostrar, a partir de ?ver=. */
export function lerVer(v: string | string[] | undefined): number {
  const n = Number(Array.isArray(v) ? v[0] : v);
  return Number.isInteger(n) && n > POR_VEZ ? Math.min(n, 960) : POR_VEZ;
}

/** Os cards, de 24 em 24. `url` é o endereço dos filtros atuais. */
export function GradeLotes({ itens, descontoMinimo, ver, url }: { itens: LoteComRaioX[]; descontoMinimo: number; ver?: number; url?: string }) {
  const mostrados = ver ? itens.slice(0, ver) : itens;
  const faltam = itens.length - mostrados.length;
  return (
    <>
      <div className="grid gap-3 sm:grid-cols-2 sm:gap-4 lg:grid-cols-3">
        {mostrados.map((i, n) => (
          <CardLote key={i.lote.id} item={i} descontoMinimo={descontoMinimo} prioridade={n < 3} />
        ))}
      </div>
      {faltam > 0 && url && (
        <div className="mt-6 text-center">
          <Link href={`${url}${url.includes("?") ? "&" : "?"}ver=${(ver ?? POR_VEZ) + POR_VEZ}`} scroll={false} prefetch={false} className="botao-sec">
            Mostrar mais {Math.min(POR_VEZ, faltam)} de {faltam}
          </Link>
        </div>
      )}
    </>
  );
}

export function Vazio({ titulo, children }: { titulo: string; children: React.ReactNode }) {
  return (
    <div className="cartao px-6 py-12 text-center">
      <p className="font-titulo text-xl font-bold">{titulo}</p>
      <div className="mx-auto mt-1 max-w-md text-slate-600">{children}</div>
    </div>
  );
}
