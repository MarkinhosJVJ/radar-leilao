import type { Veredito as V } from "@/lib/raiox";
import { Icone, type NomeIcone } from "./Icone";

export const VEREDITO: Record<V, { titulo: string; sub: string; texto: string; fundo: string; ponto: string; icone: NomeIcone }> = {
  recomendado: { titulo: "Recomendado", sub: "Nada grave no lote, no edital e no processo", texto: "text-bom", fundo: "bg-bom-claro text-bom", ponto: "bg-bom", icone: "certo" },
  atencao: { titulo: "Atenção", sub: "Confira os pontos antes de decidir", texto: "text-alerta", fundo: "bg-alerta-claro text-alerta", ponto: "bg-alerta", icone: "alerta" },
  nao_recomendado: { titulo: "Não recomendado", sub: "Tem risco grave para quem arremata", texto: "text-ruim", fundo: "bg-ruim-claro text-ruim", ponto: "bg-ruim", icone: "fechar" },
};

/** `sub`: o motivo principal (ex.: o risco crítico), no lugar do texto genérico. */
export function Veredito({ v, conferido, sub }: { v: V; conferido?: boolean; sub?: string }) {
  const r = VEREDITO[v];
  return (
    <div className={`flex items-start gap-3 rounded-lg px-4 py-3 ${r.fundo}`}>
      <Icone nome={r.icone} className="mt-0.5 size-6" />
      <div>
        <p className="font-titulo text-xl font-bold leading-6">{r.titulo}</p>
        <p className="text-sm text-asfalto">{v === "recomendado" && conferido ? "Conferido por você" : (sub ?? r.sub)}</p>
      </div>
    </div>
  );
}

export const COR_NIVEL = { critico: "border-ruim", alto: "border-alerta", medio: "border-faixa", info: "border-slate-300" } as const;
export const TEXTO_NIVEL = { critico: "text-ruim", alto: "text-alerta", medio: "text-slate-700", info: "text-slate-600" } as const;
export const ROTULO_NIVEL = { critico: "Grave", alto: "Alto", medio: "Médio", info: "Bom saber" } as const;
