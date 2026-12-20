import { describe, expect, it } from "vitest";
import { escolherAno, escolherMarca, rankearModelos } from "./fipe-auto";

const o = (codigo: string, nome: string) => ({ codigo, nome });

describe("FIPE automática", () => {
  it("acha a marca pelo nome da FIPE", () => {
    const l = [o("59", "VW - VolksWagen"), o("23", "GM - Chevrolet"), o("33", "Land Rover")];
    expect(escolherMarca(l, "Land Rover")?.codigo).toBe("33");
    expect(escolherMarca(l, "Chevrolet")?.codigo).toBe("23");
  });

  it("exige a palavra que separa a família (Evoque entre os Range Rover)", () => {
    const l = [
      o("1", "Range Rover Sport HSE 2.0 Si4 (Híbrido)"),
      o("2", "Range R.EVOQUE Si4 HSE Dyn. 2.0/Flex Aut"),
      o("3", "Range Rover Velar R-Dynamic 2.0"),
      o("4", "Range Rover EVOQUE SE 2.0 Diesel Aut."),
    ];
    const r = rankearModelos(l, "Range Rover Evoque", "", "", 2022).map((m) => m.codigo);
    expect(r).toHaveLength(2);
    expect(r).not.toContain("1");
  });

  it("prefere versão flex e recente para carro novo", () => {
    const l = [o("100", "Gol CL 1.6 Mi 2p e 4p"), o("900", "Gol Trendline 1.0 T.Flex 8V 5p"), o("50", "Golf GTi")];
    expect(rankearModelos(l, "Gol", "", "", 2015)[0].codigo).toBe("900");
    expect(rankearModelos(l, "Gol", "", "", 2015).map((m) => m.codigo)).not.toContain("50");
  });

  it("escolhe o ano e o combustível", () => {
    const anos = [o("2015-1", "2015 Gasolina"), o("2015-3", "2015 Diesel"), o("2016-1", "2016 Gasolina")];
    expect(escolherAno(anos, 2015)?.codigo).toBe("2015-1");
    expect(escolherAno(anos, 2015, "diesel")?.codigo).toBe("2015-3");
    expect(escolherAno(anos, 2017)).toBeUndefined();
  });
});

describe("FIPE automática: câmbio e motor", () => {
  it("separa 1.0MT em motor e câmbio manual", () => {
    const l = [o("1", "ONIX HATCH LT 1.4 8V FlexPower 5p Aut."), o("2", "ONIX HATCH LT 1.0 8V FlexPower 5p Mec."), o("3", "ONIX HATCH LT 1.4 8V FlexPower 5p Mec.")];
    expect(rankearModelos(l, "Onix 1.0MT LT", "", "", 2015)[0].codigo).toBe("2");
  });
});
