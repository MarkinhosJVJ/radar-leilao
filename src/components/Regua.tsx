import { brl, pct } from "@/lib/formato";

/**
 * A régua do negócio: a barra inteira é a FIPE; o trecho cheio é o que o carro custa com tudo;
 * o que sobra é o desconto de verdade. Passou da FIPE, a barra enche de vermelho.
 */
export function Regua({ custo, fipe, desconto, minimo, grande }: { custo: number | null; fipe: number | null; desconto: number | null; minimo: number; grande?: boolean }) {
  if (custo == null || !fipe || desconto == null)
    return (
      <div>
        <div className="flex items-baseline justify-between gap-2 text-sm">
          <span className="font-semibold">{custo != null ? `${brl(custo)} com tudo` : "Custo não calculado"}</span>
          <span className="text-slate-600">{fipe ? `FIPE ${brl(fipe)}` : "sem FIPE"}</span>
        </div>
        <div className={`mt-1.5 rounded-sm border border-dashed border-slate-400 bg-slate-100 ${grande ? "h-4" : "h-2.5"}`} />
      </div>
    );
  const caro = desconto < 0;
  const cheio = Math.min(100, Math.max(4, 100 - desconto));
  const bom = desconto >= minimo;
  return (
    <div>
      <div className={`flex items-baseline justify-between gap-2 ${grande ? "text-base" : "text-sm"}`}>
        <span>
          <strong className={`font-titulo font-bold ${grande ? "text-3xl" : "text-xl"}`}>{brl(custo)}</strong> <span className="text-slate-600">com tudo</span>
        </span>
        <span className="whitespace-nowrap text-slate-600">FIPE {brl(fipe)}</span>
      </div>
      <div className={`mt-1.5 flex overflow-hidden rounded-sm ${grande ? "h-4" : "h-2.5"} ${bom ? "bg-livre" : "bg-slate-300"}`} aria-hidden>
        <div className={`${caro ? "bg-ruim" : "bg-marca"} border-r-2 border-white`} style={{ width: `${cheio}%` }} />
      </div>
      <p className={`mt-1 font-semibold ${grande ? "text-base" : "text-sm"} ${caro ? "text-ruim" : bom ? "text-bom" : "text-slate-700"}`}>
        {caro ? `${pct(-desconto)} acima da FIPE` : `${pct(desconto)} abaixo da FIPE, sobra ${brl(fipe - custo)}`}
      </p>
    </div>
  );
}
