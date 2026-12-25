"use client";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { ABA_DIRETA, ABA_EXTRA, alternar, urlFiltros, type CampoLista, type Filtros, type Opcao } from "@/lib/filtros-url";
import { Icone } from "./Icone";
import { VEREDITO } from "./Veredito";

const PRACAS = [
  { valor: "radar", rotulo: "Radar", dica: "2ª praça, praça única, 1ª com bom desconto ou sem FIPE" },
  { valor: "abertos", rotulo: "Todos abertos", dica: "Todos os lotes que ainda não encerraram" },
  { valor: "2a", rotulo: "Só 2ª praça", dica: "Só os que já passaram pela 1ª praça" },
  { valor: "todos", rotulo: "Inclui encerrados", dica: "Todos, inclusive os já encerrados" },
];

const SITUACOES = [
  { valor: "radar", rotulo: "Abertos", dica: "Só o que ainda não encerrou" },
  { valor: "todos", rotulo: "Inclui encerrados", dica: "Todos, inclusive os já encerrados" },
];

const ORDENS = [
  { valor: "nota", rotulo: "Melhor nota" },
  { valor: "desconto", rotulo: "Maior desconto FIPE" },
  { valor: "lucro", rotulo: "Maior lucro na revenda" },
  { valor: "preco", rotulo: "Menor custo" },
  { valor: "data", rotulo: "Encerra antes" },
];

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
  const direta = base === ABA_DIRETA;
  const extra = base === ABA_EXTRA || direta;
  // Banco e frota filtra por quem vende; venda direta, por quem pode comprar.
  const grupo = direta ? ("comprador" as const) : ("origem" as const);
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
  const [mais, setMais] = useState(false);
  // Os que ficam dentro de "Filtros" no celular.
  const dentro = ativos.filter((a) => !/^(dia|veredito|q)/.test(a.chave)).length + (f.praca !== "radar" ? 1 : 0);

  return (
    <div className="space-y-4">
      <section className="space-y-4" aria-label="Filtros">
        <div className="grid grid-cols-[1fr_auto] gap-2 sm:flex">
          <div className="relative col-span-2 sm:flex-1">
            <Icone nome="busca" className="pointer-events-none absolute left-3 top-3 size-5 text-slate-600" />
            <input
              type="search"
              aria-label="Buscar carro"
              value={f.q ?? ""}
              onChange={(e) => digitar({ ...f, q: e.target.value || undefined })}
              placeholder={extra ? "Modelo, cidade ou vendedor" : "Modelo, cidade, placa ou processo"}
              className="campo pl-10"
            />
          </div>
          <select aria-label="Ordenar por" value={f.ordem ?? "nota"} onChange={(e) => ir({ ...f, ordem: e.target.value })} className="campo sm:w-auto">
            {ORDENS.map((o) => (
              <option key={o.valor} value={o.valor}>{o.rotulo}</option>
            ))}
          </select>
          <button type="button" aria-expanded={mais} aria-controls="mais-filtros" onClick={() => setMais(!mais)} className="botao-sec">
            <Icone nome={mais ? "fechar" : "ajustes"} />
            {mais ? "Fechar" : dentro ? `Filtros (${dentro})` : "Filtros"}
          </button>
        </div>

        {mais && (
          <div id="mais-filtros" className="cartao space-y-4 p-4">
            <div>
              <span className="rotulo">{extra ? "Situação" : "Praça"}</span>
              <div className="flex flex-wrap gap-2" role="group" aria-label={extra ? "Situação" : "Praça"}>
                {(extra ? SITUACOES : PRACAS).map((p) => (
                  <Chip key={p.valor} ativo={f.praca === p.valor} onClick={() => ir({ ...f, praca: p.valor })}>{p.rotulo}</Chip>
                ))}
              </div>
              <p className="mt-1.5 text-sm text-slate-600">{(extra ? SITUACOES : PRACAS).find((p) => p.valor === f.praca)?.dica}</p>
            </div>
            {extra && (
              <div>
                <span className="rotulo">{direta ? "Quem pode comprar" : "Quem vende"}</span>
                <div className="flex flex-wrap gap-2">
                  {opcoes[grupo].map((o) => {
                    const on = !!f[grupo]?.includes(o.valor);
                    return (
                      <Chip key={o.valor} ativo={on} onClick={() => ir(alternar(f, grupo, o.valor))} desativado={!on && !o.qtd}>
                        {o.rotulo} <Qtd n={o.qtd} />
                      </Chip>
                    );
                  })}
                </div>
              </div>
            )}
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
              <MultiSelect rotulo={direta ? "Canal" : "Leiloeiro"} opcoes={opcoes.leiloeiro} escolhidas={f.leiloeiro ?? []} onAlternar={(v) => ir(alternar(f, "leiloeiro", v))} onLimpar={() => ir({ ...f, leiloeiro: undefined })} />
              <MultiSelect rotulo="Cidade" direita opcoes={opcoes.cidade} escolhidas={f.cidade ?? []} onAlternar={(v) => ir(alternar(f, "cidade", v))} onLimpar={() => ir({ ...f, cidade: undefined })} />
              <Numero id="precoMax" rotulo="Custo até (R$)" valor={f.precoMax} exemplo="60000" onMudar={(v) => digitar({ ...f, precoMax: v })} />
              <Numero id="descontoMin" rotulo="Desconto mínimo (%)" valor={f.descontoMin} exemplo="20" onMudar={(v) => digitar({ ...f, descontoMin: v })} />
              <Numero id="anoMin" rotulo="Ano a partir de" valor={f.anoMin} exemplo="2012" onMudar={(v) => digitar({ ...f, anoMin: v })} />
            </div>
            <div className="flex flex-wrap gap-2">
              {!extra && <Chip ativo={!!f.parcelavel} onClick={() => ir({ ...f, parcelavel: f.parcelavel ? undefined : "1" })}>Aceita parcelar</Chip>}
              <Chip ativo={!!f.favoritos} onClick={() => ir({ ...f, favoritos: f.favoritos ? undefined : "1" })}>Só favoritos</Chip>
            </div>
          </div>
        )}

        <Agenda palavra={direta ? ["oferta", "ofertas"] : ["leilão", "leilões"]} dias={opcoes.dia} escolhidos={f.dia ?? []} onAlternar={(d) => ir(alternar(f, "dia", d))} />

        {/* Os vereditos dividem a largura: são o filtro mais usado. */}
        <div className="grid grid-cols-3 overflow-hidden rounded-lg border border-slate-300 bg-white" role="group" aria-label="Veredito, escolha um ou mais">
          {opcoes.veredito.map((o) => {
            const on = !!f.veredito?.includes(o.valor);
            const v = VEREDITO[o.valor as keyof typeof VEREDITO];
            return (
              <button
                key={o.valor}
                type="button"
                aria-pressed={on}
                onClick={() => ir(alternar(f, "veredito", o.valor))}
                className={`flex min-h-16 flex-col items-start justify-center border-b-4 border-l border-l-slate-300 px-3 py-2 text-left first:border-l-0 sm:flex-row sm:items-center sm:justify-start sm:gap-3 sm:px-4 ${
                  on ? `${v.fundo} border-b-current` : "border-b-transparent hover:bg-slate-50"
                }`}
              >
                <span className={`font-titulo text-2xl font-bold leading-none ${v.texto}`}>{o.qtd}</span>
                <span className="mt-1 text-sm font-semibold leading-tight sm:mt-0 sm:text-base">{o.rotulo}</span>
              </button>
            );
          })}
        </div>
      </section>

      <div className="flex min-h-11 flex-wrap items-center gap-2" aria-live="polite">
        <span className="font-semibold">{pendente ? "Atualizando…" : `${total} ${total === 1 ? "carro" : "carros"}`}</span>
        {ativos.map((a) => (
          <button
            key={a.chave}
            type="button"
            onClick={() => ir(a.remover(f))}
            aria-label={`Tirar filtro: ${a.texto}`}
            className="inline-flex min-h-9 items-center gap-1 rounded-md bg-marca/10 px-2.5 text-sm font-semibold text-marca hover:bg-marca/20"
          >
            {a.texto} <Icone nome="fechar" className="size-4" />
          </button>
        ))}
        {ativos.length > 1 && (
          <button type="button" onClick={() => ir({ praca: f.praca, ordem: f.ordem })} className="elo min-h-9 text-sm">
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
      className={`inline-flex min-h-11 items-center gap-2 rounded-md border px-3 font-semibold ${
        ativo ? "border-marca bg-marca text-white" : "border-slate-400 bg-white text-asfalto hover:border-asfalto"
      } ${desativado ? "opacity-60" : ""}`}
    >
      {children}
    </button>
  );
}

const Qtd = ({ n }: { n: number }) => <span className="text-sm font-normal opacity-80">({n})</span>;

function Numero({ id, rotulo, valor, exemplo, onMudar }: { id: string; rotulo: string; valor?: string; exemplo: string; onMudar: (v?: string) => void }) {
  return (
    <div>
      <label className="rotulo" htmlFor={id}>{rotulo}</label>
      <input
        id={id}
        value={valor ?? ""}
        onChange={(e) => onMudar(e.target.value.replace(/[^\d-]/g, "") || undefined)}
        inputMode="numeric"
        placeholder={`Ex.: ${exemplo}`}
        className="campo"
      />
    </div>
  );
}

/** Lista suspensa com caixas de seleção: marque quantas opções quiser. */
function MultiSelect({ rotulo, opcoes, escolhidas, onAlternar, onLimpar, direita }: {
  rotulo: string;
  opcoes: Opcao[];
  escolhidas: string[];
  onAlternar: (v: string) => void;
  onLimpar: () => void;
  /** No celular a lista abre alinhada à direita, para não sair da tela. */
  direita?: boolean;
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
        aria-label={`${rotulo}: ${resumo}`}
        onClick={() => setAberto(!aberto)}
        className={`campo flex items-center justify-between gap-2 text-left ${escolhidas.length ? "border-marca" : ""}`}
      >
        <span className="truncate">{resumo}</span>
        <Icone nome="seta" className="size-4" />
      </button>
      {aberto && (
        <div className={`absolute z-20 mt-1 w-72 max-w-[85vw] rounded-lg border border-slate-400 bg-white p-2 shadow-lg ${direita ? "right-0 lg:right-auto" : ""}`}>
          {opcoes.length > 6 && (
            <input autoFocus value={busca} onChange={(e) => setBusca(e.target.value)} placeholder={`Procurar ${rotulo.toLowerCase()}`} aria-label={`Procurar ${rotulo.toLowerCase()}`} className="campo mb-2" />
          )}
          <ul className="max-h-64 overflow-auto">
            {visiveis.map((o) => {
              const on = escolhidas.includes(o.valor);
              return (
                <li key={o.valor}>
                  <label className={`flex min-h-11 cursor-pointer items-center gap-2 rounded-md px-2 hover:bg-slate-100 sm:min-h-9 ${!on && !o.qtd ? "text-slate-500" : ""}`}>
                    <input type="checkbox" className="size-4 accent-marca" checked={on} onChange={() => onAlternar(o.valor)} />
                    <span className="flex-1 truncate" title={o.rotulo}>{o.rotulo}</span>
                    <Qtd n={o.qtd} />
                  </label>
                </li>
              );
            })}
            {!visiveis.length && <li className="px-2 py-2 text-slate-600">Nada encontrado</li>}
          </ul>
          {escolhidas.length > 0 && (
            <button type="button" onClick={onLimpar} className="elo mt-1 min-h-9 px-2 text-sm">Desmarcar todos</button>
          )}
        </div>
      )}
    </div>
  );
}

/** Faixa com os próximos dias: quantos leilões cada um tem. Clique para ver só esses dias (pode marcar vários). */
function Agenda({ palavra, dias, escolhidos, onAlternar }: { palavra: [string, string]; dias: Opcao[]; escolhidos: string[]; onAlternar: (d: string) => void }) {
  return (
    <div className="-mx-3 flex gap-1.5 overflow-x-auto px-3 pb-1 sm:mx-0 sm:px-0" role="group" aria-label={`Dia em que encerra (${palavra[1]}), escolha um ou mais`}>
      {dias.map((d) => {
        const on = escolhidos.includes(d.valor);
        const data = `${d.valor.slice(8, 10)}/${d.valor.slice(5, 7)}`;
        const sem = d.rotulo.includes(" ") ? d.rotulo.split(" ")[0] : d.rotulo;
        return (
          <button
            key={d.valor}
            type="button"
            aria-pressed={on}
            onClick={() => onAlternar(d.valor)}
            aria-label={`${d.rotulo.includes(" ") ? d.rotulo : `${d.rotulo} ${data}`}, ${d.qtd} ${palavra[d.qtd === 1 ? 0 : 1]}`}
            className={`flex min-h-16 w-[4.75rem] shrink-0 flex-col items-center justify-center rounded-md border leading-tight sm:flex-1 ${
              on ? "border-marca bg-marca text-white" : d.qtd ? "border-slate-300 bg-white hover:border-asfalto" : "border-transparent text-slate-600"
            }`}
          >
            <span className="text-sm font-semibold first-letter:uppercase">{sem}</span>
            <span className="font-titulo text-xl font-bold">{d.qtd || "–"}</span>
            <span className={`text-xs ${on ? "text-white" : "text-slate-600"}`}>{data}</span>
          </button>
        );
      })}
    </div>
  );
}

type Ativo = { chave: string; texto: string; remover: (f: Filtros) => Filtros };

function chipsAtivos(f: Filtros, opcoes: Record<CampoLista, Opcao[]>): Ativo[] {
  const r: Ativo[] = [];
  const rotulo = (campo: CampoLista, v: string) => opcoes[campo].find((o) => o.valor === v)?.rotulo ?? v;
  for (const v of f.dia ?? []) r.push({ chave: `dia:${v}`, texto: `dia: ${rotulo("dia", v).toLowerCase()}`, remover: (x) => alternar(x, "dia", v) });
  for (const campo of ["veredito", "origem", "comprador", "leiloeiro", "cidade"] as const)
    for (const v of f[campo] ?? []) r.push({ chave: `${campo}:${v}`, texto: rotulo(campo, v), remover: (x) => alternar(x, campo, v) });
  if (f.q) r.push({ chave: "q", texto: `“${f.q}”`, remover: (x) => ({ ...x, q: undefined }) });
  if (f.precoMax) r.push({ chave: "precoMax", texto: `até R$ ${Number(f.precoMax).toLocaleString("pt-BR")}`, remover: (x) => ({ ...x, precoMax: undefined }) });
  if (f.descontoMin) r.push({ chave: "descontoMin", texto: `desconto de ${f.descontoMin}% ou mais`, remover: (x) => ({ ...x, descontoMin: undefined }) });
  if (f.anoMin) r.push({ chave: "anoMin", texto: `de ${f.anoMin} em diante`, remover: (x) => ({ ...x, anoMin: undefined }) });
  if (f.parcelavel) r.push({ chave: "parcelavel", texto: "aceita parcelar", remover: (x) => ({ ...x, parcelavel: undefined }) });
  if (f.favoritos) r.push({ chave: "favoritos", texto: "só favoritos", remover: (x) => ({ ...x, favoritos: undefined }) });
  return r;
}
