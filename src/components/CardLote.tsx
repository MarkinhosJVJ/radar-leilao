import Link from "next/link";
import type { LoteComRaioX } from "@/lib/dados";
import { brl, dataBR, pct } from "@/lib/formato";
import { Veredito } from "./Veredito";

const PRACA = { "1a": "1ª praça", "2a": "2ª praça", encerrado: "Encerrado", indefinida: "Praça ?" } as const;

export function CardLote({ item }: { item: LoteComRaioX }) {
  const { lote, raiox } = item;
  const v = raiox.valores;
  const foto = lote.fotos[0]?.url;
  const encerra = v.praca === "1a" ? lote.data1aPraca : lote.data2aPraca;
  return (
    <Link href={`/lote/${lote.id}`} className="cartao group flex flex-col overflow-hidden transition hover:shadow-md">
      <div className="relative aspect-[16/9] bg-slate-200">
        {foto ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={foto} alt={lote.titulo} className="h-full w-full object-cover" />
        ) : (
          <div className="grid h-full place-items-center text-4xl text-slate-400">🚗</div>
        )}
        <span className="absolute left-2 top-2 rounded bg-white/90 px-1.5 py-0.5 text-[10px] font-bold text-marca">JUDICIAL</span>
        <span className="absolute right-2 top-2 rounded bg-marca/90 px-1.5 py-0.5 text-[10px] font-bold text-white">
          {PRACA[v.praca]}
        </span>
        {item.novo && (
          <span className="absolute bottom-2 left-2 rounded bg-bom px-1.5 py-0.5 text-[10px] font-bold text-white">NOVO</span>
        )}
        {lote.favorito && <span className="absolute bottom-2 right-2 text-lg">★</span>}
      </div>
      <div className="flex flex-1 flex-col gap-3 p-4">
        <div>
          <h3 className="line-clamp-2 font-semibold group-hover:text-marca-2">{lote.titulo}</h3>
          <p className="mt-0.5 text-xs font-medium uppercase text-slate-500">
            📍 {lote.cidade ?? "Cidade ?"}/{lote.uf ?? "SP"} · {item.leiloeiro ?? "—"}
          </p>
        </div>
        <Veredito v={raiox.veredito} />
        <div className="grid grid-cols-3 gap-2 text-center">
          <Tile valor={brl(v.lanceBase)} rotulo={v.origemLance === "lance atual" ? "Lance atual" : "Lance mín."} />
          <Tile valor={pct(v.descontoFipePct)} rotulo="abaixo FIPE" destaque={(v.descontoFipePct ?? 0) >= 20} />
          <Tile valor={dataBR(encerra)} rotulo="Encerramento" />
        </div>
        <p className="line-clamp-2 text-xs text-slate-600">{raiox.resumo}</p>
      </div>
    </Link>
  );
}

function Tile({ valor, rotulo, destaque }: { valor: string; rotulo: string; destaque?: boolean }) {
  return (
    <div className="rounded-lg border border-slate-200 px-1 py-2">
      <div className={`text-sm font-bold ${destaque ? "text-bom" : ""}`}>{valor}</div>
      <div className="text-[10px] uppercase text-slate-500">{rotulo}</div>
    </div>
  );
}
