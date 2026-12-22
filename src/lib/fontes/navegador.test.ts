import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { fonteDoSite, lerItemDetalhes, urlDeItem } from "./navegador";

const texto = readFileSync(join(import.meta.dirname, "coleta", "__fixtures__", "item-detalhes.txt"), "utf8");
const URL_ITEM = "https://apiceleiloes.com.br/item/17948/detalhes";
const dia = (d?: Date) => d?.toISOString().slice(0, 10);

describe("leiloeiros lidos pelo navegador", () => {
  it("aceita só páginas de lote dos sites da lista", () => {
    expect(urlDeItem(URL_ITEM)?.id).toBe("17948");
    expect(urlDeItem("https://www.apiceleiloes.com.br/item/17948/detalhes")?.fonte.slug).toBe("apiceleiloes");
    expect(urlDeItem("https://apiceleiloes.com.br/lotes/veiculo")).toBeNull();
    expect(urlDeItem("https://apiceleiloes.com.br.golpe.com/item/1/detalhes")).toBeNull();
    expect(urlDeItem("http://apiceleiloes.com.br/item/1/detalhes")).toBeNull();
    expect(fonteDoSite("www.leiloesceruli.com.br")?.nome).toBe("Flávio Ceruli Leilões");
  });

  it("lê o lote judicial", () => {
    const l = lerItemDetalhes({
      url: URL_ITEM,
      texto,
      fotos: ["/bens/0000006291/img-6291-6b0455070d4bc.jpg", "javascript:alert(1)"],
      edital: "/bens/0000006291/edital-do-leilao-6b04552105c23.pdf",
    })!;
    expect(l.idExterno).toBe("apiceleiloes-17948");
    expect(l.titulo).toBe("Nissan March 2015/2016");
    expect(l.campos).toMatchObject({
      processo: "0002831-12.2018.8.26.0286",
      cidade: "Salto",
      uf: "SP",
      avaliacao: 45927.22,
      lanceMinimo1a: 45927.22,
      lanceMinimo2a: 27556.33,
      comissaoPct: 5,
      placa: "FCU5349",
      renavam: "01078800852",
    });
    expect(dia(l.campos.data1aPraca)).toBe("2027-01-14");
    expect(dia(l.campos.data2aPraca)).toBe("2027-02-03");
    expect(l.fotos).toEqual(["https://apiceleiloes.com.br/bens/0000006291/img-6291-6b0455070d4bc.jpg"]);
    expect(l.editalUrl).toBe("https://apiceleiloes.com.br/bens/0000006291/edital-do-leilao-6b04552105c23.pdf");
    expect(l.descricao).toMatch(/RENAVAM 01078800852/);
    expect(l.descricao).not.toMatch(/Rua Safira/);
    expect(l.localGuarda).toMatch(/^Rua Safira, 54/);
  });

  it("ignora leilão extrajudicial e sites fora da lista", () => {
    expect(lerItemDetalhes({ url: URL_ITEM, texto: texto.replace("LEILÃO JUDICIAL", "LEILÃO EXTRAJUDICIAL") })).toBeNull();
    expect(lerItemDetalhes({ url: "https://outro.com.br/item/1/detalhes", texto })).toBeNull();
  });
});
