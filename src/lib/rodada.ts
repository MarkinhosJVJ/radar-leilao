import type { Lote, NovoLote } from "@/lib/db/schema";

type Datas = Pick<NovoLote, "data1aPraca" | "data2aPraca">;
const fim = (l: Datas) => (l.data2aPraca ?? l.data1aPraca)?.getTime() ?? null;

/**
 * O carro voltou em outro leilão? Sim quando a data nova é posterior ao fim do leilão guardado e
 * ele já terminou. Remarcar um leilão que ainda não aconteceu é só atualização.
 * Carro que você arrematou não muda.
 */
export function ehNovaRodada(antigo: Datas & Pick<Lote, "situacao">, novo: Datas, agora = new Date()): boolean {
  const a = fim(antigo);
  const n = fim(novo);
  if (antigo.situacao === "arrematado" || a == null || n == null) return false;
  return a < agora.getTime() && n > agora.getTime() && n - a > 86_400_000;
}

/** O que gravar quando o leilão é outro: nada do leilão velho (datas, lances, edital) pode sobrar. */
export function trocarRodada(antigo: Pick<Lote, "ajustes">, mesclado: Partial<NovoLote>, novo: NovoLote): Partial<NovoLote> {
  const ajustes = { ...antigo.ajustes };
  delete ajustes.lancePretendido;
  return {
    ...mesclado,
    data1aPraca: novo.data1aPraca ?? null,
    lanceMinimo1a: novo.lanceMinimo1a ?? null,
    data2aPraca: novo.data2aPraca ?? null,
    lanceMinimo2a: novo.lanceMinimo2a ?? null,
    lanceAtual: novo.lanceAtual ?? null,
    textoEdital: novo.textoEdital ?? null,
    editalUrl: novo.editalUrl ?? null,
    editalLidoEm: null,
    ...(novo.processo ? { processo: novo.processo } : {}),
    ...(novo.vara ? { vara: novo.vara } : {}),
    ajustes,
    situacao: "aberto",
    // Volta a aparecer como novo no radar.
    criadoEm: new Date(),
  };
}
