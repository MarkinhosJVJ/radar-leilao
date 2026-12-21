import { ROTULO_VEREDITO, type Veredito as V } from "@/lib/raiox";

const COR: Record<V, string> = {
  recomendado: "bg-bom text-white",
  atencao: "bg-alerta text-white",
  nao_recomendado: "bg-ruim text-white",
};
const ICONE: Record<V, string> = { recomendado: "✓", atencao: "!", nao_recomendado: "✕" };

/** `sub`: o motivo principal (ex.: o risco crítico), no lugar do texto genérico. */
export function Veredito({ v, conferido, grande, sub }: { v: V; conferido?: boolean; grande?: boolean; sub?: string }) {
  const r = ROTULO_VEREDITO[v];
  return (
    <div className={`inline-flex items-center gap-2 rounded-lg ${COR[v]} ${grande ? "px-4 py-2.5" : "px-2.5 py-1.5"}`}>
      <span
        className={`grid shrink-0 place-items-center rounded-full border-2 border-white/90 font-bold ${grande ? "h-7 w-7 text-sm" : "h-5 w-5 text-[10px]"}`}
      >
        {ICONE[v]}
      </span>
      <span className="leading-tight">
        <span className={`block font-semibold ${grande ? "text-base" : "text-xs"}`}>{r.titulo}</span>
        <span className={`block opacity-90 ${grande ? "text-xs" : "text-[10px]"}`}>
          {v === "recomendado" && conferido ? "Conferido por você" : (sub ?? r.sub)}
        </span>
      </span>
    </div>
  );
}

export const COR_NIVEL = {
  critico: "border-ruim bg-red-50 text-red-900",
  alto: "border-alerta bg-amber-50 text-amber-900",
  medio: "border-yellow-400 bg-yellow-50 text-yellow-900",
  info: "border-slate-300 bg-slate-50 text-slate-700",
} as const;

export const ROTULO_NIVEL = { critico: "Crítico", alto: "Alto", medio: "Médio", info: "Info" } as const;
