import { describe, expect, it } from "vitest";
import { lerLoteSupa, type LoteSupa } from "./supaleilao";

const AGORA = new Date("2026-12-22T12:00:00Z");
const base: LoteSupa = {
  id: "abc",
  title: "CHEVROLET/CELTA | 4 PORTAS | 2013/2013",
  description: "<p>Veículo Chevrolet Celta, placa ABC1D23.</p>",
  featured_image_url: "https://api.x.com.br/foto.jpg",
  evaluation_value: 30000,
  judicial_process_number: "0001089-52.2022.8.26.0272",
  judicial_court: "1ª Vara de Itapira",
  status: "futuro",
  category: { name: "Veículos" },
  city: { name: "Itapira" },
  state: { code: "SP" },
  lot_phases: [
    { phase_order: 1, announced_value: 30000 },
    { phase_order: 2, announced_value: 18000 },
  ],
  auctions: {
    status: "futuro",
    auction_type: "Judicial",
    auction_phases: [
      { name: "1º Leilão", end_date: "2027-01-08T17:00:00+00:00", phase_order: 1 },
      { name: "2º Leilão", end_date: "2027-02-04T17:00:00+00:00", phase_order: 2 },
    ],
  },
};

describe("plataforma React + Supabase", () => {
  it("lê o lote judicial com as duas praças", () => {
    const l = lerLoteSupa(base, "https://www.picellileiloes.com.br", AGORA)!;
    expect(l.url).toBe("https://www.picellileiloes.com.br/lote/abc");
    expect(l.campos).toMatchObject({
      processo: "0001089-52.2022.8.26.0272",
      cidade: "Itapira",
      uf: "SP",
      avaliacao: 30000,
      lanceMinimo1a: 30000,
      lanceMinimo2a: 18000,
    });
    expect(l.campos.data2aPraca?.toISOString()).toBe("2027-02-04T17:00:00.000Z");
  });

  it("descarta extrajudicial, imóvel, simulado e leilão já encerrado", () => {
    const site = "https://x";
    expect(lerLoteSupa({ ...base, auctions: { ...base.auctions!, auction_type: "Extrajudicial" } }, site, AGORA)).toBeUndefined();
    expect(lerLoteSupa({ ...base, category: { name: "Imóveis" } }, site, AGORA)).toBeUndefined();
    expect(lerLoteSupa({ ...base, title: "(SIMULADO) Celta" }, site, AGORA)).toBeUndefined();
    expect(lerLoteSupa(base, site, new Date("2027-03-01"))).toBeUndefined();
  });

  it("fase única vale como 2ª praça", () => {
    const l = lerLoteSupa(
      { ...base, lot_phases: [{ phase_order: 1, announced_value: 4200 }], auctions: { ...base.auctions!, auction_phases: [{ end_date: "2027-02-02T13:00:00Z", phase_order: 1 }] } },
      "https://x",
      AGORA,
    )!;
    expect(l.campos.lanceMinimo1a).toBeUndefined();
    expect(l.campos.lanceMinimo2a).toBe(4200);
  });
});
