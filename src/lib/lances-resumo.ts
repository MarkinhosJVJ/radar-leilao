export type Fechado = { loteId: number; valor: number; dataLeilao: Date | null; fipe: number | null };

const mediana = (l: number[]) => {
  const o = [...l].sort((a, b) => a - b);
  const m = o.length >> 1;
  return o.length % 2 ? o[m] : (o[m - 1] + o[m]) / 2;
};

/** Um valor por leilão (o maior lance visto) e o meio deles. */
export function resumirParecidos(linhas: Fechado[]): { qtd: number; mediana: number; pctFipe: number | null } | null {
  const maior = new Map<string, Fechado>();
  for (const l of linhas) {
    const k = `${l.loteId}:${l.dataLeilao?.getTime() ?? ""}`;
    if (l.valor > (maior.get(k)?.valor ?? 0)) maior.set(k, l);
  }
  const f = [...maior.values()];
  if (!f.length) return null;
  const pcts = f.filter((x) => x.fipe).map((x) => (x.valor / x.fipe!) * 100);
  return { qtd: f.length, mediana: mediana(f.map((x) => x.valor)), pctFipe: pcts.length ? mediana(pcts) : null };
}
