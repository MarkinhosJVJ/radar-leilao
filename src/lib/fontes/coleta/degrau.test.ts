import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { lerLoteDegrau, lerSitemapDegrau, pareceVeiculo, tituloDegrau } from "./degrau";

const fx = (n: string) => readFileSync(join(import.meta.dirname, "__fixtures__", n), "utf8");
const dia = (d?: Date) => d?.toISOString().slice(0, 10);
const SITE = "https://www.exemplo.com.br";

describe("Plataforma Degrau", () => {
  const itens = lerSitemapDegrau(fx("degrau-sitemap.xml"), SITE);

  it("lista só veículos, sem extrajudicial nem leilão de teste", () => {
    expect(itens.map((i) => i.idExterno)).toEqual(["exemplo-3153", "exemplo-2829"]);
  });

  it("lê cidade, UF e as duas praças (valores em centavos)", () => {
    const r = itens[0];
    expect(r).toMatchObject({ cidade: "São Paulo", uf: "SP", judicial: true });
    expect(r.campos).toMatchObject({ lanceMinimo1a: 25438, avaliacao: 25438, lanceMinimo2a: 15263 });
    expect(dia(r.campos?.data1aPraca)).toBe("2027-02-04");
    expect(dia(r.campos?.data2aPraca)).toBe("2027-02-24");
  });

  it("praça única com valor em reais e nome tirado do endereço", () => {
    const r = itens[1];
    expect(r.titulo).toBe("leilao de veiculo chevrolet gm meriva 2008");
    expect(r.campos).toMatchObject({ lanceMinimo2a: 891208 });
    expect(r.campos?.lanceMinimo1a).toBeUndefined();
  });

  it("lê o lote com processo em lista", () => {
    const [d] = lerLoteDegrau(fx("degrau-lote-li.html"), itens[0], SITE);
    expect(d.titulo).toBe("FIAT/FIORINO FURGÃO 1.3 F.FLEX - 2006");
    expect(d.campos).toMatchObject({
      processo: "1026369-74.2024.8.26.0001",
      vara: "7ª Vara Cível do Foro Regional I",
      placa: "DSA0842",
      cidade: "São Paulo",
      uf: "SP",
      lanceMinimo2a: 15263,
    });
    expect(d.editalUrl).toBe(`${SITE}/preview/edital.pdf`);
    expect(d.fotos).toEqual([`${SITE}/imagens/1200x1200/a.jpg`]);
  });

  it("lê o lote com processo separado por <br> e corrige UF errada pelo foro do TJSP", () => {
    const [d] = lerLoteDegrau(fx("degrau-lote-br.html"), { ...itens[1], cidade: "Brasília", uf: "DF" }, SITE);
    expect(d.campos).toMatchObject({ processo: "1007801-41.2021.8.26.0348", vara: "1ª Vara Cível", cidade: "Mauá", uf: "SP" });
    expect(d.titulo).toMatch(/^Chevrolet .*Meriva/i);
  });

  it("descarta lote sem processo judicial", () => {
    expect(lerLoteDegrau(fx("degrau-lote-extra.html"), itens[0], SITE)).toEqual([]);
  });

  it("limpa o nome do lote", () => {
    expect(tituloDegrau("Santo André (SP) | Veículo Up High Ma | Vila Silveira", {}, "")).toBe("Up High Ma");
    expect(tituloDegrau("Em Guarulhos/SP – Chevrolet Celta 1.0 LT 2013 – Até 50% de Desconto", {}, "")).toBe(
      "Chevrolet Celta 1.0 LT 2013",
    );
  });

  it("limpa prefixos e sufixos de cidade e nomes sem o carro", () => {
    expect(tituloDegrau("PRESIDENTE BERNARDES/SP - HONDA/CIVIC LXL 2005/2005", {}, "")).toBe("HONDA/CIVIC LXL 2005/2005");
    expect(tituloDegrau("VW CROSSFOX GII 2012 - Mirandópolis/SP", {}, "")).toBe("VW CROSSFOX GII 2012");
    expect(tituloDegrau("- CHEVROLET S10 LTZ - 14/15 - ARAÇATUBA/SP", {}, "")).toBe("CHEVROLET S10 LTZ - 14/15");
    expect(tituloDegrau("UM VEÍCULO VW/GOL 1.0 2005/2006", {}, "")).toBe("VW/GOL 1.0 2005/2006");
    expect(tituloDegrau("1(UM) VEÍCULO DE MARCA MODELO, VW/QUANTUM CL 2000", {}, "")).toBe("VW/QUANTUM CL 2000");
    expect(tituloDegrau("Fabricação 2010", { marca: "Fiat", modelo: "Strada", anoFabricacao: 2010, anoModelo: 2010 }, "")).toBe(
      "Fiat Strada 2010/2010",
    );
  });

  it("pula venda direta (sem data de encerramento)", () => {
    const xml = `<listings><listing><home_listing_id>9</home_listing_id><name>VW GOL 1.0 2017</name>
      <url>${SITE}/lote/leilao-de-veiculos-repasse/9/</url>
      <available_dates_price_config><end_date>1900-01-01T00:00:00</end_date><rate>3000,00 BRL</rate></available_dates_price_config>
      </listing></listings>`;
    expect(lerSitemapDegrau(xml, SITE)).toEqual([]);
  });

  it("reconhece veículo pelo nome", () => {
    expect(pareceVeiculo("LOTE 2 - VEÍCULO CHEVROLET/SPACE VAN")).toBe(true);
    expect(pareceVeiculo("BMW Automático 16V Turbo")).toBe(true);
    expect(pareceVeiculo("Terrenos em Itapetininga/SP")).toBe(false);
  });
});
