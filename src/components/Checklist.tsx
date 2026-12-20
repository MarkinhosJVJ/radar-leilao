"use client";
import { useState, useTransition } from "react";
import { salvarChecklist } from "@/app/acoes";
import type { ItemConferencia } from "@/lib/db/schema";
import type { ItemChecklist } from "@/lib/raiox/conferencia";

const PROX: Record<ItemConferencia["status"], ItemConferencia["status"]> = { pendente: "ok", ok: "problema", problema: "pendente" };
const VISUAL = {
  pendente: { c: "border-slate-300 text-slate-400", t: "" },
  ok: { c: "border-bom bg-bom text-white", t: "✓" },
  problema: { c: "border-ruim bg-ruim text-white", t: "✕" },
};

export function Checklist({ loteId, itens, salvos, conferido }: { loteId: number; itens: ItemChecklist[]; salvos: ItemConferencia[]; conferido: boolean }) {
  const [estado, setEstado] = useState<ItemConferencia[]>(
    itens.map((i) => salvos.find((s) => s.id === i.id) ?? { id: i.id, status: "pendente" }),
  );
  const [ok, setOk] = useState(conferido);
  const [pendente, start] = useTransition();
  const salvar = (novo: ItemConferencia[], c: boolean) => {
    setEstado(novo);
    setOk(c);
    start(() => salvarChecklist(loteId, novo, c));
  };
  const feitos = estado.filter((e) => e.status !== "pendente").length;
  const problemas = estado.filter((e) => e.status === "problema").length;

  return (
    <div className="space-y-3">
      <ul className="space-y-2">
        {itens.map((item, i) => {
          const s = estado[i];
          return (
            <li key={item.id} className="flex gap-3 rounded-lg border border-slate-200 p-3">
              <button
                type="button"
                aria-label={`Marcar: ${item.titulo}`}
                className={`grid h-6 w-6 shrink-0 place-items-center rounded-md border-2 text-xs font-bold ${VISUAL[s.status].c}`}
                onClick={() => salvar(estado.map((e, j) => (j === i ? { ...e, status: PROX[e.status] } : e)), ok)}
              >
                {VISUAL[s.status].t}
              </button>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium">{item.titulo}</p>
                <p className="text-xs text-slate-600">
                  {item.como}{" "}
                  {item.link && (
                    <a href={item.link} target="_blank" className="font-medium text-marca-2 underline">abrir ↗</a>
                  )}
                </p>
                <input
                  className="mt-1 w-full border-b border-dashed border-slate-200 bg-transparent text-xs outline-none focus:border-marca-2"
                  placeholder="Anotação (ex.: IPVA 2025 em aberto, R$ 1.200)"
                  defaultValue={s.nota}
                  onBlur={(e) => {
                    if (e.target.value !== (s.nota ?? ""))
                      salvar(estado.map((x, j) => (j === i ? { ...x, nota: e.target.value } : x)), ok);
                  }}
                />
              </div>
            </li>
          );
        })}
      </ul>
      <div className="flex flex-wrap items-center gap-3 text-sm">
        <span className="text-slate-600">
          {feitos}/{itens.length} conferidos{problemas ? ` · ${problemas} com problema` : ""}
          {pendente ? " · salvando…" : ""}
        </span>
        <label className="ml-auto flex items-center gap-2 font-medium">
          <input type="checkbox" checked={ok} onChange={(e) => salvar(estado, e.target.checked)} />
          Conferi tudo e o lote está aprovado para lance
        </label>
      </div>
    </div>
  );
}
