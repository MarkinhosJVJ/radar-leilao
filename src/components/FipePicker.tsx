"use client";
import { useEffect, useState, useTransition } from "react";
import { definirFipe } from "@/app/acoes";
import { semelhanca } from "@/lib/fontes/fipe";

type Op = { codigo: string; nome: string };

async function get<T>(q: string): Promise<T> {
  const r = await fetch(`/api/fipe?${q}`);
  const j = await r.json();
  if (!r.ok) throw new Error(j.erro ?? "Erro na FIPE");
  return j as T;
}

/** Escolha guiada marca → modelo → ano, já sugerindo o que mais parece com o lote. */
export function FipePicker({ loteId, marcaLote, modeloLote, anoLote }: { loteId: number; marcaLote?: string | null; modeloLote?: string | null; anoLote?: number | null }) {
  const [marcas, setMarcas] = useState<Op[]>([]);
  const [modelos, setModelos] = useState<Op[]>([]);
  const [anos, setAnos] = useState<Op[]>([]);
  const [marca, setMarca] = useState("");
  const [modelo, setModelo] = useState("");
  const [ano, setAno] = useState("");
  const [busca, setBusca] = useState(modeloLote ?? "");
  const [erro, setErro] = useState<string | null>(null);
  const [pendente, start] = useTransition();

  const escolherMarca = (codigo: string) => {
    setMarca(codigo);
    setModelos([]);
    setModelo("");
    setAnos([]);
    setAno("");
    if (codigo) get<Op[]>(`marca=${codigo}`).then(setModelos).catch((e) => setErro(e.message));
  };

  const escolherModelo = (codigo: string) => {
    setModelo(codigo);
    setAnos([]);
    setAno("");
    if (!codigo) return;
    get<Op[]>(`marca=${marca}&modelo=${codigo}`)
      .then((a) => {
        setAnos(a);
        const achou = anoLote && a.find((x) => x.nome.startsWith(String(anoLote)));
        if (achou) setAno(achou.codigo);
      })
      .catch((e) => setErro(e.message));
  };

  useEffect(() => {
    get<Op[]>("")
      .then((m) => {
        setMarcas(m);
        const alvo = (marcaLote ?? "").toLowerCase().replace("ë", "e").split(" ")[0];
        const achou = alvo && m.find((x) => x.nome.toLowerCase().includes(alvo));
        if (achou) escolherMarca(achou.codigo);
      })
      .catch((e) => setErro(e.message));
     
  }, [marcaLote]);

  const ordenados = [...modelos]
    .map((m) => ({ ...m, s: semelhanca(busca, m.nome) }))
    .filter((m) => !busca || m.s > 0)
    .sort((a, b) => b.s - a.s);

  const salvar = () =>
    start(async () => {
      try {
        const v = await get<{ valor: number; codigoFipe: string; modelo: string; mesReferencia: string }>(
          `marca=${marca}&modelo=${modelo}&ano=${ano}`,
        );
        await definirFipe(loteId, v);
      } catch (e) {
        setErro((e as Error).message);
      }
    });

  if (erro)
    return (
      <p className="rounded-lg bg-amber-50 p-3 text-xs text-amber-900">
        {erro}. Informe o valor da FIPE à mão em &quot;Editar dados do lote&quot;.
      </p>
    );

  return (
    <div className="grid gap-2 sm:grid-cols-2">
      <select className="campo" value={marca} onChange={(e) => escolherMarca(e.target.value)} aria-label="Marca FIPE">
        <option value="">{marcas.length ? "Marca" : "Carregando marcas…"}</option>
        {marcas.map((m) => (
          <option key={m.codigo} value={m.codigo}>{m.nome}</option>
        ))}
      </select>
      <input className="campo" value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Filtrar modelo (ex.: city exl)" aria-label="Filtrar modelo" />
      <select className="campo sm:col-span-2" value={modelo} onChange={(e) => escolherModelo(e.target.value)} disabled={!modelos.length} aria-label="Modelo FIPE">
        <option value="">{marca && !modelos.length ? "Carregando…" : `Modelo (${ordenados.length})`}</option>
        {ordenados.map((m) => (
          <option key={m.codigo} value={m.codigo}>{m.nome}</option>
        ))}
      </select>
      <select className="campo" value={ano} onChange={(e) => setAno(e.target.value)} disabled={!anos.length} aria-label="Ano FIPE">
        <option value="">Ano / combustível</option>
        {anos.map((a) => (
          <option key={a.codigo} value={a.codigo}>{a.nome}</option>
        ))}
      </select>
      <button type="button" className="botao" disabled={!ano || pendente} onClick={salvar}>
        {pendente ? "Buscando…" : "Usar este valor FIPE"}
      </button>
    </div>
  );
}
