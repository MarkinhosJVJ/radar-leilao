import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { lerDetalheGrupoLance, lerListaGrupoLance } from "./grupolance";
import { lerDetalheMega, lerListaMega } from "./mega";
import { lerConsultaPublicjud, lerEditalPublicjud, linkDoLote, separarVeiculos } from "./publicjud";
import { cidadeUf, ehCarro } from "./util";
import { lerDetalheZuk, lerListaZuk } from "./zuk";

// Páginas reais salvas em dez/2026 (dados de pessoas físicas trocados por fictícios).
const fx = (n: string) => readFileSync(join(import.meta.dirname, "__fixtures__", n), "utf8");
const dia = (d?: Date) => d?.toISOString().slice(0, 10);

describe("Mega Leilões", () => {
  const { itens, paginas } = lerListaMega(fx("mega-lista.html"));
  it("lê a listagem com praças", () => {
    expect(paginas).toBe(1);
    expect(itens).toHaveLength(36);
    const focus = itens.find((i) => i.idExterno === "J131528")!;
    expect(focus).toMatchObject({ judicial: true, cidade: "Mogi Guaçu", uf: "SP" });
    expect(focus.campos).toMatchObject({ lanceMinimo1a: 58000, lanceMinimo2a: 34800 });
    expect(dia(focus.campos?.data2aPraca)).toBe("2027-01-21");
  });
  it("lê a página do lote", () => {
    const r = itens.find((i) => i.idExterno === "J131868")!;
    const d = lerDetalheMega(fx("mega-lote.html"), r);
    expect(d.campos).toMatchObject({
      processo: "1009303-71.2023.8.26.0048",
      marca: "Volkswagen",
      modelo: "Jetta CL AF",
      anoModelo: 2020,
      placa: "FUZ1B42",
      chassi: "3VWHJ6BU5LM005759",
      avaliacao: 112071,
      cidade: "Atibaia",
      uf: "SP",
      combustivel: "flex",
    });
    expect(d.descricao).toMatch(/Renajud/);
    expect(d.descricao).not.toMatch(/IMPOSSIBILIDADE DE ARREPENDIMENTO/);
    expect(d.editalUrl).toMatch(/edital.*\.pdf$/);
    expect(d.fotos.length).toBeGreaterThan(3);
  });
});

describe("Grupo Lance", () => {
  const itens = lerListaGrupoLance(fx("grupolance-lista.html"));
  it("lê a listagem e separa judicial de extrajudicial", () => {
    expect(itens.length).toBe(32);
    expect(itens.find((i) => i.idExterno === "29176")?.judicial).toBe(false);
    const etios = itens.find((i) => i.idExterno === "29161")!;
    expect(etios).toMatchObject({ judicial: true, cidade: "Atibaia", uf: "SP" });
    expect(etios.campos).toMatchObject({ lanceMinimo1a: 58507.6, lanceMinimo2a: 35104.56 });
  });
  it("lê a página do lote sem misturar outros lotes", () => {
    const d = lerDetalheGrupoLance(fx("grupolance-lote.html"), { idExterno: "29115", url: "https://www.grupolance.com.br/x", titulo: "x", judicial: true });
    expect(d.titulo).toBe("Veículo VW/Gol CL MC, cor preta, ano/modelo 2015/2015");
    expect(d.campos).toMatchObject({
      marca: "Volkswagen",
      modelo: "Gol CL MC",
      placa: "FPQ5200",
      processo: "0004745-58.2022.8.26.0032",
      avaliacao: 40545,
      lanceMinimo1a: 40545,
      lanceMinimo2a: 20272.5,
      cidade: "Araçatuba",
    });
    expect(dia(d.campos.data2aPraca)).toBe("2027-02-23");
    expect(d.descricao).toMatch(/DIREITOS \(QUITADOS\)/);
  });
});

describe("Portal Zuk", () => {
  const itens = lerListaZuk(fx("zuk-lista.html"));
  it("lê a listagem", () => {
    expect(itens).toHaveLength(30);
    expect(itens.filter((i) => i.uf === "SP").length).toBe(20);
  });
  it("lê a página do lote, inclusive a 1ª praça que já passou", () => {
    const r = itens.find((i) => i.idExterno === "38313-239569")!;
    const d = lerDetalheZuk(fx("zuk-lote.html"), r);
    expect(d.campos).toMatchObject({
      marca: "Renault",
      modelo: "SANDERO ST16RSCE",
      placa: "FAE5551",
      processo: "0030816-29.2013.8.26.0577",
      lanceMinimo1a: 55397.53,
      lanceMinimo2a: 33311.65,
      avaliacao: 55397.53,
    });
    expect(d.descricao).toMatch(/responsabilidade do Arrematante/);
    expect(d.editalUrl).toMatch(/\.pdf$/);
  });
});

describe("Publicjud", () => {
  it("link do lote: só usa o do leiloeiro se apontar para um lote, não para a página inicial", () => {
    const pj = "https://www.publicjud.com.br/edital/124056";
    expect(linkDoLote("https://www.d1lance.com.br", pj)).toBe(pj);
    expect(linkDoLote("http://www.lancetotal.com.br/", pj)).toBe(pj);
    expect(linkDoLote("https://www.picellileiloes.com.br/lote/001-gmvectra", pj)).toBe("https://www.picellileiloes.com.br/lote/001-gmvectra");
    expect(linkDoLote("https://site.com.br/?lote=12", pj)).toBe("https://site.com.br/?lote=12");
    expect(linkDoLote(undefined, pj)).toBe(pj);
    expect(linkDoLote("www.site.com.br", pj)).toBe(pj);
  });

  it("lê a consulta", () => {
    const l = lerConsultaPublicjud(fx("publicjud-consulta.html"));
    expect(l).toHaveLength(86);
    expect(l[0]).toMatchObject({ idExterno: "pj-124298", cidade: "Itapira", uf: "SP" });
  });
  it("lê o edital do veículo", () => {
    const [d, ...resto] = lerEditalPublicjud(fx("publicjud-edital.html"), {
      idExterno: "pj-124298",
      url: "https://www.publicjud.com.br/edital/124298",
      titulo: "",
      judicial: true,
    });
    expect(resto).toHaveLength(0);
    expect(d.titulo).toBe("Chevrolet CELTA 2013, prata");
    expect(d.campos).toMatchObject({
      processo: "0001089-52.2022.8.26.0272",
      placa: "FGY2I05",
      chassi: "9BGRP48F0DG224338",
      avaliacao: 30000,
      lanceMinimo1a: 30000,
      lanceMinimo2a: 18000,
      cidade: "Itapira",
    });
    expect(dia(d.campos.data2aPraca)).toBe("2027-02-04");
    expect(d.leiloeiro?.slug).toBe("picellileiloes.com.br");
    expect(d.url).toMatch(/picellileiloes/);
    expect(d.editalUrl).toMatch(/\.pdf$/);
    expect(d.textoEdital).toMatch(/subroga-se no pre/);
  });
  it("separa editais com vários veículos", () => {
    const t = "Edital...\nLOTE 01 - VW Gol, placa ABC1D23, chassi 9BWZZZ377VT004251\nLOTE 02 - Fiat Uno, placa XYZ9K88\nLOTE 03 - Imóvel";
    expect(separarVeiculos(t)).toHaveLength(2);
    expect(separarVeiculos("um carro só, placa ABC1D23")).toHaveLength(1);
  });
});

describe("filtros", () => {
  it("só carros", () => {
    expect(ehCarro("Carro Volkswagen Jetta")).toBe(true);
    expect(ehCarro("Caminhonete Chevrolet S10")).toBe(true);
    expect(ehCarro("Empilhadeira Toyota, FB RE 18")).toBe(false);
    expect(ehCarro("Motocicleta Honda/Biz 125")).toBe(false);
    expect(ehCarro("Semi-Reboque SR Guerra 2008")).toBe(false);
    expect(ehCarro("Caminhão Mercedes-Benz L 1313")).toBe(false);
    expect(ehCarro("REB/Facchini SRF CB, ano/modelo 2002/2003")).toBe(false);
    expect(ehCarro("VW/16.170 BT Diesel, 1994 / 1994, cor branca")).toBe(false);
    expect(ehCarro("Volkswagen 24.280 Constellation")).toBe(false);
    // Textos reais da Sodré: "cilindradas" também aparece em carro.
    expect(ehCarro("Honda City LX CVT, placa final 5, com capacidade para 05 passageiros, com 1.496 cilindradas.")).toBe(true);
    expect(ehCarro("Land Rover Evoque, potência de 190, 2179 cilindradas, à diesel")).toBe(true);
    expect(ehCarro("Chevrolet Classic LS, com 1.000 cilindradas")).toBe(true);
    expect(ehCarro("Honda NXR, com 160 cilindradas")).toBe(false);
    expect(ehCarro("Veículo Yamaha, 02 passageiros, com 249 cilindradas")).toBe(false);
    expect(ehCarro("VW/Gol 1.0, preço R$ 16.170")).toBe(true);
  });
  it("cidade e UF", () => {
    expect(cidadeUf("São José dos Campos / SP - Jardim")).toEqual({ cidade: "São José dos Campos", uf: "SP" });
    expect(cidadeUf("Rua Guiomar Novaes, Araçatuba, SP")).toEqual({ cidade: "Araçatuba", uf: "SP" });
    // A Mega usa "NI"/"SI" quando não informa o estado: não é estado, fica vazio (e o lote não é descartado).
    expect(cidadeUf("Não Informando - NI")).toEqual({});
    expect(cidadeUf("Rod. Anhanguera, Km 306,5 - Ribeirão Preto/SP")).toEqual({ cidade: "Ribeirão Preto", uf: "SP" });
    expect(cidadeUf("Sem Informação / SI")).toEqual({});
  });
});

describe("filtro de carros", () => {
  it("tira motos que vêm sem a palavra moto", async () => {
    const { ehCarro } = await import("./util");
    expect(ehCarro("HONDA/C100 BIZ")).toBe(false);
    expect(ehCarro("Honda CG 160 Titan")).toBe(false);
    expect(ehCarro("Yamaha Fazer 250")).toBe(false);
    expect(ehCarro("Honda Civic LXR 2.0")).toBe(true);
    expect(ehCarro("Honda Fit EX")).toBe(true);
    expect(ehCarro("Chevrolet Onix 1.0")).toBe(true);
  });
});
