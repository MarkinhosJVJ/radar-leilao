import { describe, expect, it } from "vitest";
import { ehNovaRodada, trocarRodada } from "./rodada";

const d = (s: string) => new Date(`${s}T14:00:00-03:00`);
const agora = d("2026-12-25");

describe("carro que voltou a leilão", () => {
  const velho = { situacao: "aberto", data1aPraca: d("2026-11-01"), data2aPraca: d("2026-11-20") };
  it("reconhece o leilão novo", () => {
    expect(ehNovaRodada(velho, { data1aPraca: d("2027-01-10"), data2aPraca: d("2027-01-30") }, agora)).toBe(true);
    expect(ehNovaRodada({ ...velho, situacao: "perdido" }, { data2aPraca: d("2027-01-30") }, agora)).toBe(true);
  });
  it("não troca quando o guardado ainda vai acontecer, quando a data é velha ou quando você arrematou", () => {
    expect(ehNovaRodada({ ...velho, data2aPraca: d("2027-01-05") }, { data2aPraca: d("2027-01-30") }, agora)).toBe(false);
    expect(ehNovaRodada(velho, { data2aPraca: d("2026-11-22") }, agora)).toBe(false);
    expect(ehNovaRodada({ ...velho, situacao: "arrematado" }, { data2aPraca: d("2027-01-30") }, agora)).toBe(false);
    expect(ehNovaRodada(velho, {}, agora)).toBe(false);
  });
  it("não deixa sobrar nada do leilão velho", () => {
    const r = trocarRodada({ ajustes: { debitos: 500, lancePretendido: 9000 } }, { titulo: "Gol" }, { titulo: "Gol", data2aPraca: d("2027-01-30") });
    expect(r).toMatchObject({ lanceAtual: null, data1aPraca: null, textoEdital: null, situacao: "aberto", ajustes: { debitos: 500 } });
    expect(r.ajustes).not.toHaveProperty("lancePretendido");
  });
});
