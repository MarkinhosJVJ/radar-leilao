/** Filtros do painel e sua URL. Sem dependências: pode ser usado no navegador. */

/** Filtros do painel. Os de lista aceitam várias opções ao mesmo tempo (vale qualquer uma delas). */
export type Filtros = {
  q?: string;
  veredito?: string[];
  leiloeiro?: string[];
  cidade?: string[];
  praca?: string;
  precoMax?: string;
  descontoMin?: string;
  anoMin?: string;
  parcelavel?: string;
  favoritos?: string;
  ordem?: string;
};

export const CAMPOS_LISTA = ["veredito", "leiloeiro", "cidade"] as const;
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

/** Monta a URL do painel para estes filtros (o que é padrão fica de fora). */
export function urlFiltros(f: Filtros): string {
  const p = new URLSearchParams();
  for (const [k, v] of Object.entries(f)) {
    if (v == null || v === "") continue;
    if (Array.isArray(v)) v.forEach((x) => p.append(k, x));
    else if (!(k === "praca" && v === "radar") && !(k === "ordem" && v === "nota")) p.set(k, v);
  }
  const s = p.toString();
  return s ? `/?${s}` : "/";
}

/** Liga ou desliga uma opção de um filtro de lista. */
export function alternar(f: Filtros, campo: CampoLista, valor: string): Filtros {
  const atual = f[campo] ?? [];
  const nova = atual.includes(valor) ? atual.filter((x) => x !== valor) : [...atual, valor];
  return { ...f, [campo]: nova.length ? nova : undefined };
}

export type Opcao = { valor: string; rotulo: string; qtd: number };
