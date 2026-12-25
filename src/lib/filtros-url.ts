/** Filtros do painel e sua URL. Sem dependências: pode ser usado no navegador. */

/** Filtros do painel. Os de lista aceitam várias opções ao mesmo tempo (vale qualquer uma delas). */
export type Filtros = {
  q?: string;
  veredito?: string[];
  /** Só na aba Banco e frota: "banco" e/ou "frota". */
  origem?: string[];
  /** Só na aba Venda direta: "cpf", "cnpj" e/ou "confirmar". */
  comprador?: string[];
  leiloeiro?: string[];
  cidade?: string[];
  /** Dias do próximo leilão (AAAA-MM-DD, horário de São Paulo). */
  dia?: string[];
  praca?: string;
  precoMax?: string;
  descontoMin?: string;
  anoMin?: string;
  parcelavel?: string;
  favoritos?: string;
  ordem?: string;
};

export const CAMPOS_LISTA = ["veredito", "origem", "comprador", "leiloeiro", "cidade", "dia"] as const;
export type CampoLista = (typeof CAMPOS_LISTA)[number];

/** Nome que aparece para quem não tem leiloeiro ou cidade. */
export const SEM_INFO = "(sem informação)";

type Params = Record<string, string | string[] | undefined>;

/** Lê os filtros da URL. Listas vêm repetidas (?veredito=a&veredito=b) ou separadas por vírgula. */
export function lerFiltros(sp: Params): Filtros {
  const f: Filtros = {};
  for (const [k, v] of Object.entries(sp)) {
    if (v == null) continue;
    const valores = (Array.isArray(v) ? v : [v]).map((x) => x.trim()).filter(Boolean);
    if (!valores.length) continue;
    if ((CAMPOS_LISTA as readonly string[]).includes(k)) {
      const lista = [...new Set(valores.flatMap((x) => (k === "cidade" ? [x] : x.split(","))).map((x) => x.trim()).filter(Boolean))];
      if (lista.length) f[k as CampoLista] = lista;
    } else if (["q", "praca", "precoMax", "descontoMin", "anoMin", "parcelavel", "favoritos", "ordem"].includes(k)) {
      (f as Record<string, string>)[k] = valores[0];
    }
  }
  if (!f.praca) f.praca = "radar";
  return f;
}

/** Aba dos leilões que não são judiciais. */
export const ABA_EXTRA = "/banco-e-frota";

/** Aba da venda sem leilão. */
export const ABA_DIRETA = "/venda-direta";

/** Monta a URL do painel (ou de outra aba, em `base`) para estes filtros; o que é padrão fica de fora. */
export function urlFiltros(f: Filtros, base = "/"): string {
  const p = new URLSearchParams();
  for (const [k, v] of Object.entries(f)) {
    if (v == null || v === "") continue;
    if (Array.isArray(v)) v.forEach((x) => p.append(k, x));
    else if (!(k === "praca" && v === "radar") && !(k === "ordem" && v === "nota")) p.set(k, v);
  }
  const s = p.toString();
  return s ? `${base}?${s}` : base;
}

/** Liga ou desliga uma opção de um filtro de lista. */
export function alternar(f: Filtros, campo: CampoLista, valor: string): Filtros {
  const atual = f[campo] ?? [];
  const nova = atual.includes(valor) ? atual.filter((x) => x !== valor) : [...atual, valor];
  return { ...f, [campo]: nova.length ? nova : undefined };
}

export type Opcao = { valor: string; rotulo: string; qtd: number };

/** Dia (AAAA-MM-DD) de uma data no horário de São Paulo. */
export function diaSP(d: Date): string {
  return d.toLocaleDateString("en-CA", { timeZone: "America/Sao_Paulo" });
}

/** Soma dias a um AAAA-MM-DD. */
export function somarDias(dia: string, n: number): string {
  const t = Date.UTC(+dia.slice(0, 4), +dia.slice(5, 7) - 1, +dia.slice(8, 10)) + n * 86_400_000;
  return new Date(t).toISOString().slice(0, 10);
}

const SEMANA = ["dom", "seg", "ter", "qua", "qui", "sex", "sáb"];

/** "Hoje", "Amanhã" ou "qua 23/12". */
export function rotuloDia(dia: string, hoje: string): string {
  if (dia === hoje) return "Hoje";
  if (dia === somarDias(hoje, 1)) return "Amanhã";
  const sem = SEMANA[new Date(dia + "T12:00:00Z").getUTCDay()];
  return `${sem} ${dia.slice(8, 10)}/${dia.slice(5, 7)}`;
}

/** Hora no horário de São Paulo, "14h" ou "14h30". */
export function horaSP(d: Date): string {
  const [h, m] = d.toLocaleTimeString("pt-BR", { timeZone: "America/Sao_Paulo", hour: "2-digit", minute: "2-digit" }).split(":");
  return m === "00" ? `${+h}h` : `${+h}h${m}`;
}
