/**
 * Tabela FIPE via API pública Parallelum (espelho da tabela oficial da FIPE).
 * Fluxo: marca → modelo → ano → valor.
 */
const BASE = process.env.FIPE_API_URL ?? "https://parallelum.com.br/fipe/api/v1/carros";

export type Opcao = { codigo: string; nome: string };
export type ValorFipe = {
  valor: number;
  marca: string;
  modelo: string;
  anoModelo: number;
  combustivel: string;
  codigoFipe: string;
  mesReferencia: string;
};

/** Cache opcional (o banco guarda as respostas para poupar a API, que tem limite diário). */
export type CacheFipe = {
  ler(chave: string): Promise<unknown | undefined>;
  gravar(chave: string, dados: unknown): Promise<void>;
};
let cache: CacheFipe | null = null;
export function usarCacheFipe(c: CacheFipe) {
  cache = c;
}

/** Limite de consultas à API por varredura (o resto fica para a próxima). */
let orcamento = Infinity;
export function limitarConsultasFipe(n: number) {
  orcamento = n;
}
export class SemOrcamentoFipe extends Error {}

async function get<T>(path: string): Promise<T> {
  const guardado = await cache?.ler(path).catch(() => undefined);
  if (guardado !== undefined) return guardado as T;
  if (orcamento <= 0) throw new SemOrcamentoFipe("Limite de consultas à FIPE desta varredura atingido.");
  orcamento--;
  const res = await fetch(`${BASE}${path}`, {
    headers: { Accept: "application/json" },
    signal: AbortSignal.timeout(15_000),
    cache: "no-store",
  });
  if (res.status === 429) throw new Error("A API da FIPE atingiu o limite diário; tento de novo na próxima varredura.");
  if (!res.ok) throw new Error(`FIPE respondeu ${res.status}`);
  const dados = (await res.json()) as T;
  await cache?.gravar(path, dados).catch(() => undefined);
  return dados;
}

const str = (o: { codigo: string | number; nome: string }): Opcao => ({ codigo: String(o.codigo), nome: o.nome });

export async function marcas(): Promise<Opcao[]> {
  return (await get<{ codigo: string; nome: string }[]>("/marcas")).map(str);
}

export async function modelos(marca: string): Promise<Opcao[]> {
  const r = await get<{ modelos: { codigo: number; nome: string }[] }>(`/marcas/${marca}/modelos`);
  return r.modelos.map(str);
}

export async function anos(marca: string, modelo: string): Promise<Opcao[]> {
  return (await get<{ codigo: string; nome: string }[]>(`/marcas/${marca}/modelos/${modelo}/anos`)).map(str);
}

export async function valor(marca: string, modelo: string, ano: string): Promise<ValorFipe> {
  const r = await get<{
    Valor: string;
    Marca: string;
    Modelo: string;
    AnoModelo: number;
    Combustivel: string;
    CodigoFipe: string;
    MesReferencia: string;
  }>(`/marcas/${marca}/modelos/${modelo}/anos/${ano}`);
  return {
    valor: Number(r.Valor.replace(/[^\d,]/g, "").replace(",", ".")),
    marca: r.Marca,
    modelo: r.Modelo,
    anoModelo: r.AnoModelo,
    combustivel: r.Combustivel,
    codigoFipe: r.CodigoFipe,
    mesReferencia: r.MesReferencia.trim(),
  };
}

/** Pontua o quanto um nome da FIPE parece com o modelo do lote (para sugerir a opção certa). */
export function semelhanca(alvo: string, nome: string): number {
  const tk = (s: string) =>
    s
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .split(/[^a-z0-9.]+/)
      .filter((x) => x.length > 1);
  const a = new Set(tk(alvo));
  const b = tk(nome);
  if (!a.size || !b.length) return 0;
  return b.filter((x) => a.has(x)).length / Math.max(a.size, 1);
}
