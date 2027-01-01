/** final = preço de venda que você informou; vale mais que qualquer lance visto. */
export type Fechado = { loteId: number; valor: number; dataLeilao: Date | null; fipe: number | null; final?: number | null };

const mediana = (l: number[]) => {
  const o = [...l].sort((a, b) => a - b);
  const m = o.length >> 1;
  return o.length % 2 ? o[m] : (o[m - 1] + o[m]) / 2;
};

/** Um valor por leilão (o preço final informado ou o maior lance visto) e o meio deles. */
export function resumirParecidos(
  linhas: Fechado[],
): { qtd: number; mediana: number; pctFipe: number | null; finais: number } | null {
  const maior = new Map<string, Fechado>();
  for (const l of linhas) {
    const k = `${l.loteId}:${l.dataLeilao?.getTime() ?? ""}`;
    if (l.valor > (maior.get(k)?.valor ?? 0)) maior.set(k, l);
  }
  // O preço informado é do último leilão do carro: só substitui o lance desse leilão.
  const ultimo = new Map<number, string>();
  for (const [k, l] of maior) {
    const atual = ultimo.get(l.loteId);
    if (!atual || (l.dataLeilao?.getTime() ?? 0) > (maior.get(atual)!.dataLeilao?.getTime() ?? 0)) ultimo.set(l.loteId, k);
  }
  const f = [...maior.entries()].map(([k, l]) => (l.final && ultimo.get(l.loteId) === k ? { ...l, valor: l.final, usouFinal: true } : { ...l, usouFinal: false }));
  if (!f.length) return null;
  const pcts = f.filter((x) => x.fipe).map((x) => (x.valor / x.fipe!) * 100);
  return {
    qtd: f.length,
    mediana: mediana(f.map((x) => x.valor)),
    pctFipe: pcts.length ? mediana(pcts) : null,
    finais: f.filter((x) => x.usouFinal).length,
  };
}
