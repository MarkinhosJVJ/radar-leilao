import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { decodificar } from "./http";
import { anosDoTitulo, lerCartoesSodre, lerDetalheSodre, type CartaoSodre } from "./sodre";
import { ehCarro } from "./util";

// Cartões como o navegador mostra a lista de judiciais (carros) e páginas de lote reais, salvas em dez/2026.
const dir = join(import.meta.dirname, "__fixtures__");
const cartoes: CartaoSodre[] = JSON.parse(readFileSync(join(dir, "sodre-cards.json"), "utf8"));
const pagina = (id: string) => decodificar(new Uint8Array(readFileSync(join(dir, `sodre-lote-${id}.html`))));
const dia = (d?: Date) => d?.toISOString().slice(0, 10);

describe("Sodré Santoro", () => {
  const itens = lerCartoesSodre(cartoes);

  it("lê os cartões da listagem", () => {
    expect(itens).toHaveLength(15);
    expect(itens.every((i) => i.judicial && ehCarro(i.titulo))).toBe(true);
    const evoque = itens.find((i) => i.idExterno === "sodre-2834923")!;
    expect(evoque).toMatchObject({
      titulo: "LAND ROVER EVOQUE PRESTIGE P22 14/15",
      url: "https://leilao.sodresantoro.com.br/leilao/29392/lote/2834923/",
      cidade: "Sertãozinho",
      uf: "SP",
    });
    expect(evoque.campos?.vara).toBe("4ª VARA CRIMINAL DE RIBEIRÃO PRETO/SP");
    // "Lance atual" só quando já tem lance.
    expect(itens.find((i) => i.idExterno === "sodre-2835661")!.campos?.lanceAtual).toBe(34600);
    expect(evoque.campos?.lanceAtual).toBeUndefined();
  });

  it("lê a página do lote em 1ª praça (lance inicial = avaliação)", () => {
    const r = itens.find((i) => i.idExterno === "sodre-2834923")!;
    const d = lerDetalheSodre(pagina("2834923"), r);
    expect(d.campos).toMatchObject({
      processo: "0015395-95.2025.8.26.0506",
      vara: "4ª Vara Criminal de Ribeirão Preto/SP",
      marca: "Land Rover",
      modelo: "EVOQUE PRESTIGE P22",
      anoFabricacao: 2014,
      anoModelo: 2015,
      km: 95564,
      combustivel: "diesel",
      avaliacao: 78128,
      lanceMinimo1a: 78128,
      cidade: "Sertãozinho",
    });
    expect(dia(d.campos.data1aPraca)).toBe("2027-01-26");
    expect(d.fotos).toHaveLength(10);
    expect(d.fotos[0]).toMatch(/^https:\/\/photos\.sodresantoro\.com\.br\/veiculos\/29392\/2834923\/.+\?ims=x597$/);
    expect(d.editalUrl).toBe("https://arquivos.sodresantoro.com.br/anexos/29392_NULL_30393.pdf");
    expect(d.descricao).toMatch(/^Land Rover Evoque Prestige P22, branca/);
    expect(d.localGuarda).toMatch(/Sertãozinho\/SP$/);
  });

  it("lê a página do lote em 2ª praça com lance e acentos certos (página com Latin-1 e UTF-8 misturados)", () => {
    const r = itens.find((i) => i.idExterno === "sodre-2835661")!;
    const d = lerDetalheSodre(pagina("2835661"), r);
    expect(d.campos).toMatchObject({
      processo: "1002026-50.2025.8.26.0010",
      vara: "2ª Vara e Ofício Cível do Foro Regional do Ipiranga/SP",
      placa: "QQW7B48",
      chassi: "9BWKB45U1KP050301",
      avaliacao: 53000,
      lanceAtual: 34600,
      cidade: "São Paulo",
      uf: "SP",
    });
    expect(dia(d.campos.data2aPraca)).toBe("2027-01-21");
    expect(d.campos.data1aPraca).toBeUndefined();
  });

  it("separa os anos abreviados do título", () => {
    expect(anosDoTitulo("HONDA CIVIC LXS 07/07")).toEqual({ semAnos: "HONDA CIVIC LXS", campos: { anoFabricacao: 2007, anoModelo: 2007 } });
    expect(anosDoTitulo("FORD PAMPA 87/87").campos).toEqual({ anoFabricacao: 1987, anoModelo: 1987 });
    expect(anosDoTitulo("FIAT UNO").campos).toEqual({});
  });
});

describe("decodificar", () => {
  it("aceita UTF-8 e Latin-1 na mesma página", () => {
    const utf8 = new TextEncoder().encode("Praça ");
    const latin1 = Uint8Array.from([0x50, 0x72, 0x61, 0xe7, 0x61]); // "Praça" em Latin-1
    const junto = new Uint8Array([...utf8, ...latin1]);
    expect(decodificar(junto)).toBe("Praça Praça");
    expect(decodificar(new TextEncoder().encode("São Paulo"))).toBe("São Paulo");
  });
});

it("tira o número do pátio do nome da cidade", () => {
  const texto = "Leilão 29393 - 0001\n4128\nHONDA CITY 15/15\n(TJ) - 2ª VARA ESTADUAL\n26/01/27 11:00\n30 dias\nLance inicial (R$)\n38.463,60\nGUARULHOS I / SP\n-";
  expect(lerCartoesSodre([{ href: "https://leilao.sodresantoro.com.br/leilao/29393/lote/2834962/", texto }])[0]).toMatchObject({ cidade: "Guarulhos", uf: "SP" });
});

it("lê a comissão e as taxas de vistoria e remoção do judicial", () => {
  const html = "<ul><li>Comissão: 8.00% do valor do lance</li><li>Outros Débitos: 450,00</li></ul><p>Descrição Detalhada</p><p>Honda Civic</p><p>Dados sujeitos a alteração.</p>";
  const d = lerDetalheSodre(html, { idExterno: "sodre-1", url: "https://leilao.sodresantoro.com.br/leilao/1/lote/1/", titulo: "HONDA CIVIC LXS 07/07", judicial: true });
  expect(d.campos.comissaoPct).toBe(8);
  expect(d.taxas).toBe(450);
});
