"use client";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { ABA_EXTRA, alternar, urlFiltros, type CampoLista, type Filtros, type Opcao } from "@/lib/filtros-url";

const PRACAS = [
  { valor: "radar", rotulo: "Radar", dica: "2ª praça, praça única, 1ª com bom desconto ou sem FIPE" },
  { valor: "abertos", rotulo: "Todos abertos", dica: "Todos os lotes que ainda não encerraram" },
  { valor: "2a", rotulo: "Só 2ª praça", dica: "Só lotes já na 2ª praça" },
  { valor: "todos", rotulo: "Inclui encerrados", dica: "Todos, inclusive os já encerrados" },
];

const SITUACOES = [
  { valor: "radar", rotulo: "Abertos", dica: "Leilões que ainda não encerraram" },
  { valor: "todos", rotulo: "Inclui encerrados", dica: "Todos, inclusive os já encerrados" },
];

const ORDENS = [
  { valor: "nota", rotulo: "Melhor nota" },
  { valor: "desconto", rotulo: "Maior desconto FIPE" },
  { valor: "lucro", rotulo: "Maior lucro na revenda" },
  { valor: "preco", rotulo: "Menor custo" },
  { valor: "data", rotulo: "Encerra antes" },
];

const COR_VEREDITO: Record<string, string> = {
  recomendado: "bg-bom",
  atencao: "bg-alerta",
  nao_recomendado: "bg-ruim",
};

type Props = {
  filtros: Filtros;
  opcoes: Record<CampoLista, Opcao[]>;
  total: number;
  /** Caminho da aba (padrão: o radar judicial). */
  base?: string;
  children: React.ReactNode;
};

/** Filtros que se aplicam na hora: cada clique ou digitação atualiza a lista sem recarregar a página. */
export function PainelFiltros({ filtros, opcoes, total, base = "/", children }: Props) {
  const router = useRouter();
  const extra = base === ABA_EXTRA;
  const [pendente, iniciar] = useTransition();
  const [f, setF] = useState(filtros);
  const espera = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Quando a URL muda por fora (voltar do navegador, cartões do resumo), acompanha.
  const chave = urlFiltros(filtros, base);
  useEffect(() => {
    if (!espera.current) setF(filtros);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chave]);

  const ir = (novo: Filtros) => {
    if (espera.current) clearTimeout(espera.current);
    espera.current = null;
    setF(novo);
    iniciar(() => router.replace(urlFiltros(novo, base), { scroll: false }));
  };
  /** Campos de texto: espera a pessoa parar de digitar. */
  const digitar = (novo: Filtros) => {
    setF(novo);
    if (espera.current) clearTimeout(espera.current);
    espera.current = setTimeout(() => {
      espera.current = null;
      iniciar(() => router.replace(urlFiltros(novo, base), { scroll: false }));
    }, 450);
  };

  const ativos = chipsAtivos(f, opcoes);

  return (
    <div className="space-y-4">
      <section className="cartao space-y-4 p-4">
        <div className="flex flex-wrap items-end gap-3">
          <div className="min-w-56 flex-1">
            <label className="rotulo" htmlFor="q">Buscar</label>
            <input
              id="q"
              type="search"
              value={f.q ?? ""}
              onChange={(e) => digitar({ ...f, q: e.target.value || undefined })}
              placeholder={extra ? "Modelo, cidade, leiloeiro ou vendedor" : "Modelo, cidade, placa, leiloeiro ou processo"}
              className="campo"
            />
          </div>
          <div>
            <span className="rotulo">{extra ? "Situação" : "Praça"}</span>
            <div className="flex flex-wrap rounded-lg border border-slate-300 bg-white p-0.5" role="group" aria-label={extra ? "Situação" : "Praça"}>
              {(extra ? SITUACOES : PRACAS).map((p) => (
                <button
                  key={p.valor}
                  type="button"
                  title={p.dica}
                  aria-pressed={f.praca === p.valor}
                  onClick={() => ir({ ...f, praca: p.valor })}
                  className={`rounded-md px-3 py-1.5 text-sm font-medium transition ${
                    f.praca === p.valor ? "bg-marca text-white" : "text-slate-600 hover:bg-slate-100"
                  }`}
                >
                  {p.rotulo}
                </button>
              ))}
            </div>
          </div>
          <div>
            <label className="rotulo" htmlFor="ordem">Ordenar por</label>
            <select id="ordem" value={f.ordem ?? "nota"} onChange={(e) => ir({ ...f, ordem: e.target.value })} className="campo">
              {ORDENS.map((o) => (
                <option key={o.valor} value={o.valor}>{o.rotulo}</option>
              ))}
            </select>
          </div>
        </div>

        <Agenda dias={opcoes.dia} escolhidos={f.dia ?? []} onAlternar={(d) => ir(alternar(f, "dia", d))} />

        <div>
          <span className="rotulo">Veredito (escolha um ou mais)</span>
          <div className="flex flex-wrap gap-2">
            {opcoes.veredito.map((o) => {
              const on = !!f.veredito?.includes(o.valor);
              return (
                <Chip key={o.valor} ativo={on} onClick={() => ir(alternar(f, "veredito", o.valor))} desativado={!on && !o.qtd}>
                  <span className={`size-2 rounded-full ${COR_VEREDITO[o.valor]}`} />
                  {o.rotulo}
                  <Qtd n={o.qtd} ativo={on} />
                </Chip>
              );
            })}
          </div>
        </div>

        {extra && (
          <div>
            <span className="rotulo">Quem vende</span>
            <div className="flex flex-wrap gap-2">
              {opcoes.origem.map((o) => {
                const on = !!f.origem?.includes(o.valor);
                return (
                  <Chip key={o.valor} ativo={on} onClick={() => ir(alternar(f, "origem", o.valor))} desativado={!on && !o.qtd}>
                    {o.rotulo}
                    <Qtd n={o.qtd} ativo={on} />
                  </Chip>
                );
              })}
            </div>
          </div>
        )}

        <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
          <MultiSelect rotulo="Leiloeiro" opcoes={opcoes.leiloeiro} escolhidas={f.leiloeiro ?? []} onAlternar={(v) => ir(alternar(f, "leiloeiro", v))} onLimpar={() => ir({ ...f, leiloeiro: undefined })} />
          <MultiSelect rotulo="Cidade" opcoes={opcoes.cidade} escolhidas={f.cidade ?? []} onAlternar={(v) => ir(alternar(f, "cidade", v))} onLimpar={() => ir({ ...f, cidade: undefined })} />
          <Numero id="precoMax" rotulo="Custo total até (R$)" valor={f.precoMax} exemplo="60000" onMudar={(v) => digitar({ ...f, precoMax: v })} />
          <Numero id="descontoMin" rotulo="Desconto FIPE mínimo (%)" valor={f.descontoMin} exemplo="20" onMudar={(v) => digitar({ ...f, descontoMin: v })} />
          <Numero id="anoMin" rotulo="Ano a partir de" valor={f.anoMin} exemplo="2012" onMudar={(v) => digitar({ ...f, anoMin: v })} />
        </div>

        <div className="flex flex-wrap gap-2">
          {!extra && <Chip ativo={!!f.parcelavel} onClick={() => ir({ ...f, parcelavel: f.parcelavel ? undefined : "1" })}>Aceita parcelar (art. 895)</Chip>}
          <Chip ativo={!!f.favoritos} onClick={() => ir({ ...f, favoritos: f.favoritos ? undefined : "1" })}>★ Só favoritos</Chip>
        </div>
      </section>

      <div className="flex min-h-8 flex-wrap items-center gap-2 text-sm" aria-live="polite">
        <span className="font-semibold">
          {pendente ? "Atualizando…" : `${total} ${total === 1 ? "lote" : "lotes"}`}
        </span>
        {ativos.map((a) => (
          <button
            key={a.chave}
            type="button"
            onClick={() => ir(a.remover(f))}
            className="inline-flex items-center gap-1 rounded-full bg-marca/10 px-2.5 py-1 text-xs font-medium text-marca hover:bg-marca/20"
            title="Remover este filtro"
          >
            {a.texto} <span aria-hidden>×</span>
          </button>
        ))}
        {ativos.length > 0 && (
          <button type="button" onClick={() => ir({ praca: f.praca, ordem: f.ordem })} className="text-xs text-slate-500 underline hover:text-slate-800">
            Limpar filtros
          </button>
        )}
      </div>

      <div className={`transition-opacity ${pendente ? "pointer-events-none opacity-50" : ""}`} aria-busy={pendente}>
        {children}
      </div>
    </div>
  );
}

function Chip({ ativo, desativado, onClick, children }: { ativo: boolean; desativado?: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={ativo}
      onClick={onClick}
      className={`inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-sm font-medium transition ${
        ativo ? "border-marca bg-marca text-white" : "border-slate-300 bg-white text-slate-700 hover:border-slate-400"
      } ${desativado ? "opacity-50" : ""}`}
    >
      {children}
    </button>
  );
}

function Qtd({ n, ativo }: { n: number; ativo?: boolean }) {
  return <span className={`rounded-full px-1.5 text-xs ${ativo ? "bg-white/20" : "bg-slate-100 text-slate-600"}`}>{n}</span>;
}

function Numero({ id, rotulo, valor, exemplo, onMudar }: { id: string; rotulo: string; valor?: string; exemplo: string; onMudar: (v?: string) => void }) {
  return (
    <div>
      <label className="rotulo" htmlFor={id}>{rotulo}</label>
      <input
        id={id}
        value={valor ?? ""}
        onChange={(e) => onMudar(e.target.value.replace(/[^\d-]/g, "") || undefined)}
        inputMode="numeric"
        placeholder={exemplo}
        className="campo"
      />
    </div>
  );
}

/** Lista suspensa com caixas de seleção: marque quantas opções quiser. */
function MultiSelect({ rotulo, opcoes, escolhidas, onAlternar, onLimpar }: {
  rotulo: string;
  opcoes: Opcao[];
  escolhidas: string[];
  onAlternar: (v: string) => void;
  onLimpar: () => void;
}) {
  const [aberto, setAberto] = useState(false);
  const [busca, setBusca] = useState("");
  const caixa = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!aberto) return;
    const fora = (e: MouseEvent) => { if (!caixa.current?.contains(e.target as Node)) setAberto(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") setAberto(false); };
    document.addEventListener("mousedown", fora);
    document.addEventListener("keydown", esc);
    return () => { document.removeEventListener("mousedown", fora); document.removeEventListener("keydown", esc); };
  }, [aberto]);

  const visiveis = useMemo(() => {
    const n = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
    const b = n(busca);
    return b ? opcoes.filter((o) => n(o.rotulo).includes(b)) : opcoes;
  }, [busca, opcoes]);

  const resumo = !escolhidas.length ? "Todos" : escolhidas.length === 1 ? escolhidas[0] : `${escolhidas.length} escolhidos`;

  return (
    <div className="relative" ref={caixa}>
      <span className="rotulo">{rotulo}</span>
      <button
        type="button"
        aria-expanded={aberto}
        onClick={() => setAberto(!aberto)}
        className={`campo flex items-center justify-between gap-2 text-left ${escolhidas.length ? "border-marca-2" : ""}`}
      >
        <span className="truncate">{resumo}</span>
        <span aria-hidden className="text-slate-400">▾</span>
      </button>
      {aberto && (
        <div className="absolute z-20 mt-1 w-72 max-w-[90vw] rounded-xl border border-slate-200 bg-white p-2 shadow-lg">
          {opcoes.length > 6 && (
            <input autoFocus value={busca} onChange={(e) => setBusca(e.target.value)} placeholder={`Procurar ${rotulo.toLowerCase()}`} className="campo mb-2" />
          )}
          <ul className="max-h-64 overflow-auto">
            {visiveis.map((o) => {
              const on = escolhidas.includes(o.valor);
              return (
                <li key={o.valor}>
                  <label className={`flex cursor-pointer items-center gap-2 rounded-md px-2 py-1.5 text-sm hover:bg-slate-50 ${!on && !o.qtd ? "text-slate-400" : ""}`}>
                    <input type="checkbox" checked={on} onChange={() => onAlternar(o.valor)} />
                    <span className="flex-1 truncate" title={o.rotulo}>{o.rotulo}</span>
                    <Qtd n={o.qtd} />
                  </label>
                </li>
              );
            })}
            {!visiveis.length && <li className="px-2 py-1.5 text-sm text-slate-500">Nada encontrado</li>}
          </ul>
          {escolhidas.length > 0 && (
            <button type="button" onClick={onLimpar} className="mt-1 w-full rounded-md px-2 py-1 text-left text-xs text-slate-500 underline hover:text-slate-800">
              Desmarcar todos
            </button>
          )}
        </div>
      )}
    </div>
  );
}

/** Faixa com os próximos dias: quantos leilões cada um tem. Clique para ver só esses dias (pode marcar vários). */
function Agenda({ dias, escolhidos, onAlternar }: { dias: Opcao[]; escolhidos: string[]; onAlternar: (d: string) => void }) {
  return (
    <div>
      <span className="rotulo">Dia do leilão (escolha um ou mais)</span>
      <div className="-mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1" role="group" aria-label="Dia do leilão">
        {dias.map((d) => {
          const on = escolhidos.includes(d.valor);
          const [sem, data] = d.rotulo.includes(" ") ? d.rotulo.split(" ") : [d.rotulo, `${d.valor.slice(8, 10)}/${d.valor.slice(5, 7)}`];
          return (
            <button
              key={d.valor}
              type="button"
              aria-pressed={on}
              onClick={() => onAlternar(d.valor)}
              title={`${d.qtd} ${d.qtd === 1 ? "leilão" : "leilões"} em ${data}`}
              className={`flex w-16 shrink-0 flex-col items-center rounded-xl border px-1 py-1.5 transition ${
                on ? "border-marca bg-marca text-white" : d.qtd ? "border-slate-300 bg-white hover:border-slate-400" : "border-slate-200 bg-slate-50 text-slate-400"
              }`}
            >
              <span className="text-[11px] font-semibold capitalize leading-tight">{sem}</span>
              <span className={`text-[10px] leading-tight ${on ? "text-white/80" : "text-slate-500"}`}>{data}</span>
              <span className={`mt-0.5 text-lg font-bold leading-tight ${!on && d.qtd ? "text-marca" : ""}`}>{d.qtd}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

type Ativo = { chave: string; texto: string; remover: (f: Filtros) => Filtros };

function chipsAtivos(f: Filtros, opcoes: Record<CampoLista, Opcao[]>): Ativo[] {
  const r: Ativo[] = [];
  const rotulo = (campo: CampoLista, v: string) => opcoes[campo].find((o) => o.valor === v)?.rotulo ?? v;
  for (const v of f.dia ?? []) r.push({ chave: `dia:${v}`, texto: `leilão ${rotulo("dia", v).toLowerCase()}`, remover: (x) => alternar(x, "dia", v) });
  for (const campo of ["veredito", "origem", "leiloeiro", "cidade"] as const)
    for (const v of f[campo] ?? []) r.push({ chave: `${campo}:${v}`, texto: rotulo(campo, v), remover: (x) => alternar(x, campo, v) });
  if (f.q) r.push({ chave: "q", texto: `“${f.q}”`, remover: (x) => ({ ...x, q: undefined }) });
  if (f.precoMax) r.push({ chave: "precoMax", texto: `até R$ ${Number(f.precoMax).toLocaleString("pt-BR")}`, remover: (x) => ({ ...x, precoMax: undefined }) });
  if (f.descontoMin) r.push({ chave: "descontoMin", texto: `desconto ≥ ${f.descontoMin}%`, remover: (x) => ({ ...x, descontoMin: undefined }) });
  if (f.anoMin) r.push({ chave: "anoMin", texto: `ano ≥ ${f.anoMin}`, remover: (x) => ({ ...x, anoMin: undefined }) });
  if (f.parcelavel) r.push({ chave: "parcelavel", texto: "aceita parcelar", remover: (x) => ({ ...x, parcelavel: undefined }) });
  if (f.favoritos) r.push({ chave: "favoritos", texto: "só favoritos", remover: (x) => ({ ...x, favoritos: undefined }) });
  return r;
}
