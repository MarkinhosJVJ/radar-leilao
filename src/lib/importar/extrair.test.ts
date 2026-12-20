import { describe, expect, it } from "vitest";
import { dataHora, dinheiro, extrairDoTexto } from "./extrair";

const EXEMPLO = `LOTE 01 - HONDA CITY EXL 2018/2018
Veículo marca Honda, modelo City EXL, ano 2018/2018, cor prata, flex, placa FJK-3A21, chassi 93HGM6850JZ123456, Renavam 01145678901, 54.300 km.
Localização do bem: Pátio Guarulhos - Guarulhos/SP
Processo: 1005113-24.2014.8.26.0099 - 2ª Vara Cível do Foro de Guarulhos
Avaliação: R$ 62.000,00
1º Leilão: 10/12/2026 às 14:00 - Lance mínimo: R$ 62.000,00
2º Leilão: 15/01/2027 às 14:00 - Lance mínimo: R$ 37.200,00 (60% da avaliação)
Lance atual: R$ 38.000,00
Comissão do leiloeiro: 5% sobre o valor da arrematação.`;

describe("helpers", () => {
  it("dinheiro", () => {
    expect(dinheiro("R$ 37.200,00")).toBe(37200);
    expect(dinheiro("1.234.567,8")).toBe(1234567.8);
    expect(dinheiro("500")).toBe(500);
  });
  it("data no horário de Brasília", () => {
    expect(dataHora("15/01/2027 às 14:00")?.toISOString()).toBe("2027-01-15T17:00:00.000Z");
    expect(dataHora("15/01/2027 14h")?.toISOString()).toBe("2027-01-15T17:00:00.000Z");
  });
});

describe("extrairDoTexto", () => {
  const e = extrairDoTexto(EXEMPLO);
  it("veículo", () => {
    expect(e).toMatchObject({
      marca: "Honda",
      anoFabricacao: 2018,
      anoModelo: 2018,
      placa: "FJK3A21",
      chassi: "93HGM6850JZ123456",
      renavam: "01145678901",
      cor: "prata",
      combustivel: "flex",
      km: 54300,
    });
    expect(e.modelo).toMatch(/^city exl$/i);
  });
  it("local e processo", () => {
    expect(e).toMatchObject({ cidade: "Guarulhos", uf: "SP", processo: "1005113-24.2014.8.26.0099" });
    expect(e.vara).toMatch(/2ª Vara Cível/);
  });
  it("valores e praças", () => {
    expect(e).toMatchObject({
      avaliacao: 62000,
      lanceMinimo1a: 62000,
      lanceMinimo2a: 37200,
      lanceAtual: 38000,
      comissaoPct: 5,
    });
    expect(e.data2aPraca?.toISOString()).toBe("2027-01-15T17:00:00.000Z");
  });
  it("2ª praça em percentual da avaliação", () => {
    const x = extrairDoTexto("Avaliado em R$ 50.000,00. 2ª Praça: 20/01/2027 por 60% do valor da avaliação.");
    expect(x.lanceMinimo2a).toBe(30000);
  });
  it("formato do card do story", () => {
    const x = extrairDoTexto("Ford Fusion\nSÃO MANUEL/SP\nJUDICIAL");
    expect(x).toMatchObject({ marca: "Ford", modelo: "Fusion", cidade: "São Manuel", uf: "SP" });
  });
});

describe("ajustes de coleta", () => {
  it("usa a data de encerramento da praça e aceita 'placas'", () => {
    const e = extrairDoTexto(
      "1ª Praça: Iniciará no dia 05/01/2027 às 17h40 e encerrará no dia 08/01/2027 às 17h40. DO VALOR DO LANCE MÍNIMO: R$ 30.000,00\n" +
        "2ª Praça: Iniciará no dia 08/01/2027 às 17h40 e se encerrará no dia 04/02/2027 às 17h40. DO VALOR DO LANCE MÍNIMO: R$ 18.000,00\n" +
        "um veículo marca Volkswagen, modelo Jetta CL AF, placas FUZ1B42, ano 2019/2020",
    );
    expect(e.data1aPraca?.toISOString()).toBe("2027-01-08T20:40:00.000Z");
    expect(e.data2aPraca?.toISOString()).toBe("2027-02-04T20:40:00.000Z");
    expect(e.lanceMinimo2a).toBe(18000);
    expect(e.placa).toBe("FUZ1B42");
  });
});

describe("marca e modelo", () => {
  it.each([
    ["Veículo VW/Gol CL MC, cor preta, ano/modelo 2015/2015", "Volkswagen", "Gol CL MC"],
    ["Carro Volkswagen Jetta CL AF - 2019/2020", "Volkswagen", "Jetta CL AF"],
    ["Veículo GM/Chevrolet Onix 1.0MT LT, 2014/2015", "Chevrolet", "Onix 1.0MT LT"],
    ["FIAT/PALIO FIREFLEX,, 2007 / 2008, cor cinza", "Fiat", "PALIO FIREFLEX"],
    ["Carro, RENAULT/SANDERO ST16RSCE,FLEX, 2018 / 2019", "Renault", "SANDERO ST16RSCE"],
    ["I/SUBARU IMPREZA SWWRX, ano de fabricação e modelo 2003", "Subaru", "IMPREZA SWWRX"],
  ])("%s", (texto, marca, modelo) => {
    const e = extrairDoTexto(texto);
    expect(e.marca).toBe(marca);
    expect(e.modelo).toBe(modelo);
  });
  it("álcool/gasolina é flex", () => {
    expect(extrairDoTexto("combustível álcool/gasolina").combustivel).toBe("flex");
  });
});

describe("casos da coleta", () => {
  it("Range Rover e ano solto no título", () => {
    const e = extrairDoTexto("Carro Range Rover Evoque - 2022\nplaca GEM0G03");
    expect(e.marca).toBe("Land Rover");
    expect(e.modelo).toBe("Range Rover Evoque");
    expect(e.anoModelo).toBe(2022);
    expect(extrairDoTexto("Carro, Fiat/Tempra IE, 1995, cor vermelha").anoModelo).toBe(1995);
  });
});
