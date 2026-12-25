import { describe, expect, it } from "vitest";
import { anosDoChassi, escolherAno, escolherMarca, escolherVersao, gruposDeAnos, maisPerto, modeloDaDescricao, rankearModelos } from "./fipe-auto";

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

describe("FIPE automática: lotes difíceis", () => {
  it("ignora 'Nova'/'New' antes do modelo (NOVA SAVEIRO)", () => {
    const l = [o("1", "Saveiro Robust 1.6 Total Flex 8V CS"), o("2", "Golf GTi"), o("3", "New Beetle 2.0")];
    expect(rankearModelos(l, "NOVA SAVEIRO RB MBVS", "", "flex", 2019)[0].codigo).toBe("1");
    expect(rankearModelos(l, "New Beetle", "", "", 2010)[0].codigo).toBe("3");
  });

  it("junta letra e número que a FIPE escreve com hífen (F1000 = F-1000, S-10 = S10)", () => {
    const l = [o("1", "F-1000 3.9 Diesel"), o("2", "F-250 XL 3.9 Diesel"), o("3", "S10 Pick-Up 2.8 Diesel")];
    expect(rankearModelos(l, "F1000", "", "diesel", 1990).map((m) => m.codigo)).toEqual(["1"]);
    expect(rankearModelos(l, "F 1000", "", "diesel", 1990)[0].codigo).toBe("1");
    expect(rankearModelos(l, "S-10", "", "diesel", 2012)[0].codigo).toBe("3");
  });

  it("tira o ano do modelo do chassi (10º caractere)", () => {
    expect(anosDoChassi("9BWZZZ377VP527031", 2026)).toEqual([1997]);
    expect(anosDoChassi("9BFEXXL38KDB16535", 2026)).toEqual([2019, 1989]);
    expect(anosDoChassi("9BWAB45U1KP050301", 2026)).toEqual([2019, 1989]);
    expect(anosDoChassi("9BWZZZ377", 2026)).toEqual([]);
    expect(anosDoChassi(null, 2026)).toEqual([]);
  });

  it("escolhe quais anos tentar, do mais certo ao aproximado", () => {
    expect(gruposDeAnos({ anoModelo: 2015, anoFabricacao: 2014 }, 2026)).toEqual([[2015], [2014, 2016]]);
    expect(gruposDeAnos({ anoFabricacao: 2014 }, 2026)).toEqual([[2015, 2014]]);
    expect(gruposDeAnos({ chassi: "9BWZZZ377VP527031" }, 2026)).toEqual([[1997]]);
    expect(gruposDeAnos({}, 2026)).toEqual([]);
  });

  it("lê o modelo completo da descrição ('marca/modelo VW/GOL CL 1.6 MI')", () => {
    expect(modeloDaDescricao("Um veículo da marca/modelo VW/GOL CL 1.6 MI, placas CDY5A66")).toBe("GOL CL 1.6 MI");
    expect(modeloDaDescricao("Uma caminhonete, marca FORD, modelo FORD F 1000, placa BHA1774")).toBe("FORD F 1000");
    expect(modeloDaDescricao("Sem nada aqui")).toBe("");
  });

  it("entre anos possíveis, fica com o valor mais perto da avaliação", () => {
    const v = (valor: number, anoModelo: number) => ({ valor, anoModelo }) as never;
    expect(maisPerto([v(60000, 2019), v(9000, 1989)], 12000)).toMatchObject({ anoModelo: 1989 });
    expect(maisPerto([v(60000, 2019), v(9000, 1989)], null)).toMatchObject({ anoModelo: 2019 });
  });
});

describe("FIPE automática: grafias diferentes", () => {
  it("aceita abreviação da FIPE quando o nome completo não acha o ano ('Adv.' = Adventure)", () => {
    const l = [o("1", "Strada Adventure 1.6 mpi 16V CE"), o("2", "Strada Adv/Adv.TRYON/LOCKER 1.8 mpi Flex"), o("3", "Strada 1.4 mpi Fire Flex 8V CE")];
    expect(rankearModelos(l, "Strada Adventure Flex", "", "flex", 2007).map((m) => m.codigo)).toEqual(["1"]);
    expect(rankearModelos(l, "Strada Adventure Flex", "", "flex", 2007, false)[0].codigo).toBe("2");
  });

  it("junta palavras que a FIPE escreve juntas ('Cross Fox' = CROSSFOX)", () => {
    const l = [o("1", "Saveiro CROSS 1.6 Mi Total Flex 8V CE"), o("2", "CROSSFOX 1.6 Mi Total Flex 8V 5p")];
    expect(rankearModelos(l, "Cross Fox", "", "", 2006)[0].codigo).toBe("2");
  });

  it("tolera erro de digitação no modelo ('CURRIER' = Courier)", () => {
    const l = [o("1", "Courier 1.6 L/ 1.6 Flex"), o("2", "Corcel II L 1.6")];
    expect(rankearModelos(l, "CURRIER", "", "flex", 2009)[0].codigo).toBe("1");
  });
});

describe("FIPE automática: versões que o lote não cita", () => {
  const nomes = (l: ReturnType<typeof o>[], ...a: [string, string?, string?, number?]) => rankearModelos(l, ...a).map((m) => m.nome);

  it("Gol comum não vira GTi", () => {
    const l = [o("1", "Gol GTi 2000 16V"), o("2", "Gol 1.0 Plus 16v 2p"), o("3", "Gol 1000 Mi 16V/ Ouro 4p")];
    expect(nomes(l, "GOL 16V", "", "gasolina", 2000)[2]).toBe("Gol GTi 2000 16V");
    expect(nomes(l, "Gol GTi", "", "", 2000)[0]).toBe("Gol GTi 2000 16V");
  });

  it("entende XC60, CR-V e EcoSport escritos de outro jeito", () => {
    expect(nomes([o("1", "S80 4.4 V8 315cv AWD Aut."), o("2", "XC 60 R-DESIGN 3.0 304cv AWD 5p")], "XC60 3.0T AWD")[0]).toMatch(/^XC 60/);
    expect(nomes([o("1", "CITY Sedan LX 1.5 Flex 16V 4p Mec."), o("2", "CR-V LX 2.0 16V 2WD Mec.")], "CRV LX")[0]).toMatch(/^CR-V/);
    expect(nomes([o("1", "Focus Fastback SE 2.0 Flex Aut."), o("2", "EcoSport SE 1.6 16V Flex 5p Aut.")], "ECOESPORT SE AT 1.6B")[0]).toMatch(/^EcoSport/);
  });

  it("respeita motor, cabine e abreviação", () => {
    const s = [o("1", "SANDERO STEPWAY EXP. Flex 1.6 16V 5p"), o("2", "SANDERO Expression Flex 1.6 16V 5p"), o("3", "SANDERO Expression Flex 1.0 12V 5p")];
    expect(nomes(s, "SANDERO EXPR 10", "", "flex", 2018)[0]).toBe("SANDERO Expression Flex 1.0 12V 5p");
    expect(nomes([o("1", "HB20 Unique 1.0 Flex 12V Mec."), o("2", "HB20 Premium 1.6 Flex 16V Aut.")], "HB20 1.6A Prem")[0]).toMatch(/Premium 1\.6/);
    expect(nomes([o("1", "Strada Working 1.4 Fire Flex 8V CS"), o("2", "Strada Working 1.4 Fire Flex 8V CD")], "Strada WorkingCD")[0]).toMatch(/CD$/);
    expect(nomes([o("1", "S10 Pick-Up LTZ 2.4 F.Power 4x2 CD Flex"), o("2", "S10 Pick-Up LTZ 2.8 TDI 4x4 CD Dies.Aut")], "S10 LTZ DD4 l")[0]).toMatch(/Dies/);
  });

  it("entre versões possíveis usa a avaliação e guarda a faixa", () => {
    const v = (valor: number) => ({ valor }) as never;
    const l = [v(120000), v(80000), v(95000)];
    expect(escolherVersao(l, 73880)).toMatchObject({ valor: 80000, minimo: 80000, maximo: 120000 });
    expect(escolherVersao(l, null)).toMatchObject({ valor: 95000 });
    // Avaliação muito acima de todas não puxa para a versão mais cara.
    expect(escolherVersao(l, 217000)).toMatchObject({ valor: 95000 });
    expect(escolherVersao([], 1)).toBeNull();
  });
});
