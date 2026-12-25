"use client";
import { useState, useTransition } from "react";
import { salvarChecklist } from "@/app/acoes";
import { Icone } from "./Icone";
import type { ItemConferencia } from "@/lib/db/schema";
import type { ItemAuto, ItemChecklist } from "@/lib/raiox/conferencia";

const PROX: Record<ItemConferencia["status"], ItemConferencia["status"]> = { pendente: "ok", ok: "problema", problema: "pendente" };
const VISUAL = {
  pendente: { c: "border-slate-500 bg-white", t: null, nome: "não conferido" },
  ok: { c: "border-bom bg-bom text-white", t: <Icone nome="certo" className="size-5" />, nome: "tudo certo" },
  problema: { c: "border-ruim bg-ruim text-white", t: <Icone nome="fechar" className="size-5" />, nome: "com problema" },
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
      <ul className="space-y-3">
        {itens.map((item, i) => {
          const s = estado[i];
          const a = auto[item.id];
          return (
            <li key={item.id} className="flex gap-3 border-b border-slate-200 pb-3 last:border-0">
              <button
                type="button"
                aria-label={`${item.titulo}: ${VISUAL[s.status].nome}. Toque para mudar`}
                className={`grid size-11 shrink-0 place-items-center rounded-md border-2 sm:size-9 ${VISUAL[s.status].c}`}
                onClick={() => salvar(estado.map((e, j) => (j === i ? { ...e, status: PROX[e.status] } : e)), ok)}
              >
                {VISUAL[s.status].t}
              </button>
              <div className="min-w-0 flex-1">
                <p className="font-semibold">{item.titulo}</p>
                {a ? (
                  <p className={`text-sm ${a.status === "problema" ? "text-ruim" : "text-slate-700"}`}>
                    <span
                      className={`mr-1.5 rounded-sm px-1.5 py-0.5 font-semibold ${
                        a.status === "voce" ? "bg-alerta-claro text-alerta" : a.status === "ok" ? "bg-bom-claro text-bom" : "bg-ruim-claro text-ruim"
                      }`}
                    >
                      {a.status === "voce" ? "Precisa de você" : "Conferido"}
                    </span>
                    {a.texto}{" "}
                    {(a.link ?? item.link) && (
                      <a href={a.link ?? item.link} target="_blank" rel="noopener noreferrer" className="elo">Abrir</a>
                    )}
                  </p>
                ) : (
                  <p className="text-sm text-slate-600">
                    {item.como}{" "}
                    {item.link && (
                      <a href={item.link} target="_blank" rel="noopener noreferrer" className="elo">Abrir</a>
                    )}
                  </p>
                )}
                <input
                  className="campo mt-1.5"
                  aria-label={`Anotação sobre ${item.titulo}`}
                  placeholder="Anotação"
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
      <div className="flex flex-wrap items-center gap-x-3">
        <span className="text-slate-600">
          {feitos} de {itens.length} conferidos{peloSistema ? ` (${peloSistema} pelo sistema)` : ""}{problemas ? `, ${problemas} com problema` : ""}
          {pendente ? ", salvando…" : ""}
        </span>
        <label className="flex min-h-11 items-center gap-2 font-semibold sm:ml-auto">
          <input type="checkbox" className="size-5 accent-marca" checked={ok} onChange={(e) => salvar(estado, e.target.checked)} />
          Conferi tudo e o lote está aprovado para lance
        </label>
      </div>
    </div>
  );
}
