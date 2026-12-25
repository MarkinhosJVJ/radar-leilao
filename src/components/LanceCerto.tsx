"use client";
import { useState } from "react";
import { salvarAjustes } from "@/app/acoes";
import type { AjustesLote } from "@/lib/db/schema";
import { brl, pct } from "@/lib/formato";
import { lanceParaRevender, lanceParaUsar, lerReais, seArrematarPor, type EntradaLance } from "@/lib/raiox/lance";
import { BotaoEnviar } from "./BotaoEnviar";
import { Icone } from "./Icone";

type Props = {
  loteId: number;
  entrada: EntradaLance;
  ajustes: AjustesLote;
  /** Lance ou preço de agora. */
  lanceAgora: number | null;
  direta: boolean;
  judicial: boolean;
  /** Débitos conhecidos (somam na conta só quando ficam com você). */
  debitosConhecidos: number;
  debitosFicam: boolean;
  /** Texto da opção automática: "edital: não", "regra legal: não"... */
  debitosAuto: string;
  /** Alerta que muda a conta (ex.: motor com problema). */
  alerta?: string;
};

const n = (v: number) => (v ? Math.round(v).toLocaleString("pt-BR") : "0");

/** Até quanto dar de lance, com a conta aberta. Recalcula enquanto a pessoa digita; "Salvar" grava no carro. */
export function LanceCerto({ loteId, entrada, ajustes, lanceAgora, direta, judicial, debitosConhecidos, debitosFicam, debitosAuto, alerta }: Props) {
  const [uso, setUso] = useState(false);
  const [lance, setLance] = useState(ajustes.lancePretendido ? n(ajustes.lancePretendido) : "");
  const [venda, setVenda] = useState(ajustes.vendaEstimada ? n(ajustes.vendaEstimada) : "");
  const [consertos, setConsertos] = useState(ajustes.consertos != null ? n(ajustes.consertos) : "");
  const [remocao, setRemocao] = useState(ajustes.remocao != null ? n(ajustes.remocao) : "");
  const [debitos, setDebitos] = useState(ajustes.debitos != null ? n(ajustes.debitos) : "");
  const [ficam, setFicam] = useState(ajustes.debitosFicam == null ? "" : ajustes.debitosFicam ? "sim" : "nao");
  const [lucro, setLucro] = useState(entrada.lucroPct);

  const ficamComVoce = ficam ? ficam === "sim" : debitosFicam;
  const e: EntradaLance = {
    ...entrada,
    venda: lerReais(venda) || entrada.venda,
    consertos: lerReais(consertos) ?? entrada.consertos,
    remocao: lerReais(remocao) ?? entrada.remocao,
    debitos: ficamComVoce ? (lerReais(debitos) ?? debitosConhecidos) : 0,
    lucroPct: lucro,
  };
  const c = uso ? lanceParaUsar(e) : lanceParaRevender(e);
  const seu = lerReais(lance) || lanceAgora;
  const folga = seu != null ? c.lance - seu : null;
  const r = seu != null ? seArrematarPor(seu, e) : null;
  const palavra = direta ? "preço" : "lance";
  const temSeuLance = !!lerReais(lance);
  // Sem FIPE e sem venda estimada não há de onde partir.
  const falta = uso ? !e.fipe : !e.venda;

  const linhas: { k: string; v: number }[] = [
    uso ? { k: `Gasto total que vale a pena (${pct(e.usoPct)} da FIPE)`, v: c.gastoMaximo } : { k: venda && lerReais(venda) ? "Venda que você estimou" : "Venda estimada", v: e.venda },
    ...(uso ? [] : [{ k: `Seu lucro (${pct(e.lucroPct)} do que gastar)`, v: -c.lucro }]),
    { k: "Consertos", v: -e.consertos },
    { k: "Guincho", v: -e.remocao },
    ...(e.debitos ? [{ k: "Débitos que ficam com você", v: -e.debitos }] : []),
    { k: judicial ? "Transferência e vistoria" : "Taxas, documentos e frete", v: -e.outros },
    ...(c.comissao ? [{ k: direta ? "Taxa do site" : `Comissão do leiloeiro (${pct(e.comissaoPct)})`, v: -c.comissao }] : []),
  ];

  return (
    <section className="cartao p-4 sm:p-5" aria-labelledby="lance-certo">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="lance-certo" className="font-titulo text-xl font-bold leading-tight">{direta ? "Até quanto pagar" : "Até quanto dar de lance"}</h2>
        <div className="flex rounded-md bg-slate-100 p-1" role="group" aria-label="Para que é o carro">
          {[false, true].map((x) => (
            <button key={String(x)} type="button" aria-pressed={uso === x} onClick={() => setUso(x)} className={`min-h-11 rounded px-3 font-semibold ${uso === x ? "bg-white text-asfalto shadow-sm" : "text-slate-600"}`}>
              {x ? "Para usar" : "Para revender"}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-3" aria-live="polite">
        {falta ? (
          <p>{uso ? "Escolha a versão na tabela FIPE, em Valores e datas, para fazer esta conta." : "Diga abaixo por quanto venderia o carro, ou escolha a versão na tabela FIPE."}</p>
        ) : (
          <p className="font-titulo text-4xl font-bold">{c.lance ? brl(c.lance) : "Não compensa"}</p>
        )}
        {!falta && seu != null && c.lance > 0 && (
          <>
            <div className="mt-2 h-3 overflow-hidden rounded-sm bg-livre" aria-hidden>
              <div className={`h-full ${folga! < 0 ? "bg-ruim" : "bg-marca"}`} style={{ width: `${Math.min(100, Math.max(2, (seu / c.lance) * 100))}%` }} />
            </div>
            <p className={`mt-1 font-semibold ${folga! < 0 ? "text-ruim" : "text-bom"}`}>
              {folga! < 0 ? `${temSeuLance ? "Seu" : "O"} ${palavra} de ${brl(seu)} passou ${brl(-folga!)} do limite` : `${temSeuLance ? "Seu" : "O"} ${palavra} ${temSeuLance ? "" : "de agora "}é ${brl(seu)}. Ainda cabem ${brl(folga)}`}
            </p>
          </>
        )}
        {!falta && !c.lance && <p className="mt-1 font-semibold text-ruim">Os gastos passam do que o carro devolve.</p>}
        {!falta && !uso && r && (
          <p className="mt-1 text-slate-600">
            {r.lucro >= 0 ? "Por esse valor, você gasta" : "Por esse valor, você perde dinheiro: gasta"} {brl(r.total)} e {r.lucro >= 0 ? `ganha ${brl(r.lucro)} (${pct(r.retornoPct)})` : `fica ${brl(-r.lucro)} no prejuízo`}.
          </p>
        )}
      </div>

      {alerta && <p className="mt-3 rounded-md bg-alerta-claro p-3">{alerta}</p>}

      {!falta && <details className="group mt-3 border-t border-slate-200 pt-1">
        <summary className="flex min-h-11 cursor-pointer items-center font-semibold text-marca">Ver como chegamos nesse valor <Icone nome="seta" className="ml-1 size-5 transition-transform group-open:rotate-180 motion-reduce:transition-none" /></summary>
        <table className="w-full text-sm">
          <tbody>
            {linhas.map((l) => (
              <tr key={l.k} className="border-b border-slate-100">
                <td className="py-1.5 pr-3">{l.k}</td>
                <td className="whitespace-nowrap py-1.5 text-right">{l.v < 0 ? `− ${brl(-l.v)}` : brl(l.v)}</td>
              </tr>
            ))}
            <tr>
              <td className="pt-2 font-bold">{direta ? "Pague no máximo" : "Lance máximo"}</td>
              <td className="pt-2 text-right text-lg font-bold">{c.lance ? brl(c.lance) : "Não compensa"}</td>
            </tr>
          </tbody>
        </table>
      </details>}

      <form action={salvarAjustes.bind(null, loteId)} className="mt-2 grid grid-cols-2 items-end gap-3 border-t border-slate-200 pt-4">
        <p className="col-span-2 font-semibold">Mude os números e veja o resultado na hora</p>
        <Valor nome="lancePretendido" rotulo={direta ? "Sua oferta (R$)" : "Seu lance (R$)"} valor={lance} mudar={setLance} vazio={lanceAgora ? n(lanceAgora) : ""} />
        <Valor nome="vendaEstimada" rotulo="Venda (R$)" valor={venda} mudar={setVenda} vazio={entrada.venda ? n(entrada.venda) : ""} />
        <Valor nome="consertos" rotulo="Consertos (R$)" valor={consertos} mudar={setConsertos} vazio={n(entrada.consertos)} />
        <Valor nome="remocao" rotulo="Guincho (R$)" valor={remocao} mudar={setRemocao} vazio={n(entrada.remocao)} />
        <Valor nome="debitos" rotulo="Débitos (R$)" valor={debitos} mudar={setDebitos} vazio={n(debitosConhecidos)} />
        <div>
          <label className="rotulo" htmlFor="debitosFicam">Quem paga os débitos?</label>
          <select id="debitosFicam" name="debitosFicam" className="campo" value={ficam} onChange={(ev) => setFicam(ev.target.value)}>
            <option value="">Automático ({debitosAuto})</option>
            <option value="sim">Você</option>
            <option value="nao">Não é você</option>
          </select>
        </div>
        {!uso && (
          <div className="col-span-2">
            <label className="rotulo" htmlFor="lucro">Lucro que você quer: {pct(lucro)} do que gastar</label>
            <input id="lucro" type="range" min={0} max={60} step={1} value={Math.round(lucro)} onChange={(ev) => setLucro(Number(ev.target.value))} className="h-11 w-full accent-marca" />
            <p className="text-sm text-slate-600">
              {judicial ? "Sugerimos mais lucro quando o carro tem mais risco." : "Começa no limite que está nos seus ajustes."}
            </p>
          </div>
        )}
        {/* Só grava o lucro quando você mudou: assim a sugestão continua acompanhando o risco. */}
        {(ajustes.lucroPct != null || lucro !== entrada.lucroPct) && <input type="hidden" name="lucroPct" value={lucro} />}
        <div className="col-span-2">
          <BotaoEnviar>Salvar neste carro</BotaoEnviar>
        </div>
      </form>
    </section>
  );
}

function Valor({ nome, rotulo, valor, mudar, vazio }: { nome: string; rotulo: string; valor: string; mudar: (v: string) => void; vazio: string }) {
  return (
    <div>
      <label className="rotulo" htmlFor={nome}>{rotulo}</label>
      <input id={nome} name={nome} inputMode="decimal" autoComplete="off" value={valor} placeholder={vazio} onChange={(ev) => mudar(ev.target.value)} className="campo" />
    </div>
  );
}
