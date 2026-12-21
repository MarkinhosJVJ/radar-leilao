"use client";
import { useState, useTransition } from "react";
import { salvarChecklist } from "@/app/acoes";
import type { ItemConferencia } from "@/lib/db/schema";
import type { ItemAuto, ItemChecklist } from "@/lib/raiox/conferencia";

const PROX: Record<ItemConferencia["status"], ItemConferencia["status"]> = { pendente: "ok", ok: "problema", problema: "pendente" };
const VISUAL = {
  pendente: { c: "border-slate-300 text-slate-400", t: "" },
  ok: { c: "border-bom bg-bom text-white", t: "✓" },
  problema: { c: "border-ruim bg-ruim text-white", t: "✕" },
};

export function Checklist({
  loteId,
  itens,
  salvos,
  conferido,
  auto = {},
}: {
  loteId: number;
  itens: ItemChecklist[];
  salvos: ItemConferencia[];
  conferido: boolean;
  /** O que o sistema já conferiu (vale até você marcar outra coisa). */
  auto?: Record<string, ItemAuto>;
}) {
  const [estado, setEstado] = useState<ItemConferencia[]>(
    itens.map((i) => {
      const salvo = salvos.find((s) => s.id === i.id);
      if (salvo && salvo.status !== "pendente") return salvo;
      const a = auto[i.id];
      return { id: i.id, status: a && a.status !== "voce" ? a.status : "pendente", nota: salvo?.nota };
    }),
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
  const peloSistema = itens.filter((i) => auto[i.id] && auto[i.id].status !== "voce").length;

  return (
    <div className="space-y-3">
      <ul className="space-y-2">
        {itens.map((item, i) => {
          const s = estado[i];
          const a = auto[item.id];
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
                {a ? (
                  <p className={`mt-0.5 text-xs ${a.status === "problema" ? "text-ruim" : a.status === "ok" ? "text-slate-700" : "text-slate-700"}`}>
                    <span
                      className={`mr-1 rounded px-1 py-0.5 text-[10px] font-bold uppercase ${
                        a.status === "voce" ? "bg-amber-100 text-amber-800" : a.status === "ok" ? "bg-emerald-100 text-emerald-800" : "bg-red-100 text-red-800"
                      }`}
                    >
                      {a.status === "voce" ? "precisa de você" : "conferido pelo sistema"}
                    </span>
                    {a.texto}{" "}
                    {(a.link ?? item.link) && (
                      <a href={a.link ?? item.link} target="_blank" rel="noopener noreferrer" className="font-medium text-marca-2 underline">abrir ↗</a>
                    )}
                  </p>
                ) : (
                  <p className="text-xs text-slate-600">
                    {item.como}{" "}
                    {item.link && (
                      <a href={item.link} target="_blank" className="font-medium text-marca-2 underline">abrir ↗</a>
                    )}
                  </p>
                )}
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
          {feitos}/{itens.length} conferidos{peloSistema ? ` (${peloSistema} pelo sistema)` : ""}{problemas ? ` · ${problemas} com problema` : ""}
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
