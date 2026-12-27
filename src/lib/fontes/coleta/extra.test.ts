import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { CONFIG_PADRAO, raioX, type LoteRaioX } from "@/lib/raiox";
import { nomeDoComitente, origemDoComitente } from "./comitente";
import { lerLoteSodre, localNoTexto, taxasSodre, type LoteSodre } from "./sodre-extra";
import { lerOfertaCorporativa, tituloLimpo, type OfertaCorporativa } from "./superbid-extra";

const [colombo, montcalm, viracopos, patio] = JSON.parse(
  readFileSync(join(import.meta.dirname, "__fixtures__", "superbid-corporativo.json"), "utf8"),
) as OfertaCorporativa[];
const agora = new Date("2026-12-24T12:00:00-03:00");
const paraRaioX = (l: NonNullable<ReturnType<typeof lerOfertaCorporativa>>, fipe: number): LoteRaioX => ({
  tipo: "extrajudicial",
  titulo: l.titulo,
  descricao: l.descricao,
  fotos: l.fotos.map((url) => ({ url })),
  taxas: l.extrajudicial?.taxas,
  fipeValor: fipe,
  ...l.campos,
});

describe("quem vende", () => {
  it.each([
    ["banco pan s.a", "banco"],
    ["porto seguro bank", undefined],
    ["Cooperativa de Crédito, Poupança e Investimentos Dexis - Sicredi Dexis", "banco"],
    ["unidas s.a - 3", "frota"],
    ["Colombo Agroindustria SA", "frota"],
    ["AGROTERENAS S/A INDUSTRIAL CITRUS", "frota"],
    ["allianz seguros s.a", undefined],
    ["suhai seguradora s.a", undefined],
    ["PÁTIO E GUINCHO UNIVERSAL LTDA.", undefined],
    ["MUNICÍPIO DE SÃO LOURENÇO DA SERRA/SP", undefined],
    ["MVA Comercio e Serviços Automotivos Ltda", undefined],
    ["Tatiana Rodrigues Uehara", undefined],
  ])("%s → %s", (nome, origem) => expect(origemDoComitente(nome)).toBe(origem));
  it("nome legível", () => expect(nomeDoComitente("BANCO PAN S.A")).toBe("Banco Pan S.A"));
});

describe("Superbid corporativo", () => {
  it("limpa o título", () => {
    expect(tituloLimpo("FIAT STRADA ENDURANCE CS, 2021/2022, Placa FINAL 2 (SP),  (Ref.: 900403)")).toBe("FIAT STRADA ENDURANCE CS 2021/2022");
    expect(tituloLimpo("VOLKSWAGEN KOMBI ANO/MODELO 2011/2012 ID #3765516/EL")).toBe("VOLKSWAGEN KOMBI ANO/MODELO 2011/2012");
  });

  it("lê carro de frota com lance e sem processo", () => {
    const l = lerOfertaCorporativa(colombo)!;
    expect(l.extrajudicial).toEqual({ origem: "frota", comitente: "Colombo Agroindustria S.A" });
    expect(l.campos).toMatchObject({ marca: "Fiat", anoModelo: 2022, uf: "SP", cidade: "Ariranha", lanceMinimo2a: 20000, lanceAtual: 24000 });
    expect(l.campos.processo).toBeUndefined();
    expect(l.campos.data2aPraca?.toISOString()).toBe("2026-12-28T19:30:00.000Z");
  });

  it("deixa de fora sucata, pátio municipal e judicial", () => {
    expect(lerOfertaCorporativa(viracopos)).toBeUndefined();
    expect(lerOfertaCorporativa(patio)).toBeUndefined();
    expect(lerOfertaCorporativa({ ...colombo, auction: { ...colombo.auction!, subMarketplaces: [{ subMarketplaceDesc: "Judicial" }] } })).toBeUndefined();
  });

  it("débitos: comprador paga (nada consta) ou vendedor paga", () => {
    const c = raioX(paraRaioX(lerOfertaCorporativa(colombo)!, 70000), null, CONFIG_PADRAO, agora).valores.debitos;
    expect(c).toMatchObject({ ficam: true, fonte: "edital", valor: 0 });
    expect(c.trecho).toMatch(/^Será de responsabilidade do comprador/);
    const m = raioX(paraRaioX(lerOfertaCorporativa(montcalm)!, 60000), null, CONFIG_PADRAO, agora).valores.debitos;
    expect(m).toMatchObject({ ficam: false, fonte: "edital" });
  });
});

const pan: LoteSodre = {
  lot_id: 2843019,
  auction_id: 29343,
  client_name: "banco pan s.a",
  lot_is_judicial: false,
  lot_sinister: "sem sinistro",
  lot_brand: "volkswagen",
  lot_model: "spacefox",
  lot_description: "VW SPACEFOX - 2006/2007 - IPVA 2026 PAGO",
  lot_location: "curitiba i/pr",
  lot_km: 234239,
  lot_fuel: "flex",
  lot_year_manufacture: 2006,
  lot_year_model: 2007,
  lot_date_end: "2026-12-28 09:30:00",
  bid_initial: "0.00",
  bid_actual: "8800.00",
  bid_has_bid: true,
  lot_rate_information: "ComissÃ£o: 5.00% do valor do lance, DepÃ³sito de Bens: R$ 2.350,00, Outros DÃ©bitos: 123,00, Sedex: Valores",
};

describe("Sodré Santoro (banco e frota)", () => {
  it("soma a logística cobrada pelo vendedor", () => {
    expect(taxasSodre("Comissão: 5.00% do valor do lance, Depósito de Bens: R$ 2.350,00, Logística e/ou Despachante: 2.900,00, Sedex: Valores na condição de venda")).toBe(5286);
    expect(taxasSodre("Comissão: 5.00% do valor do lance, Logística e/ou Despachante: 1.500,00, Sedex: Valores na condição de venda")).toBe(1536);
    expect(taxasSodre("Comissão: 5.00% do valor do lance")).toBeUndefined();
  });
  it("lê as taxas mesmo com acentos quebrados", () => expect(taxasSodre(pan.lot_rate_information)).toBe(2509));
  it("lê o carro do banco", () => {
    const l = lerLoteSodre(pan)!;
    expect(l).toMatchObject({ idExterno: "sodre-2843019", titulo: "VOLKSWAGEN SPACEFOX 2006/2007", extrajudicial: { origem: "banco", comitente: "Banco Pan S.A", taxas: 2509 } });
    expect(l.campos).toMatchObject({ marca: "Volkswagen", modelo: "SPACEFOX", cidade: "Curitiba", uf: "PR", lanceAtual: 8800, comissaoPct: 5, km: 234239 });
  });
  it("deixa de fora seguradora e carro com sinistro", () => {
    expect(lerLoteSodre({ ...pan, client_name: "tokio marine seguradora (tms)" })).toBeUndefined();
    expect(lerLoteSodre({ ...pan, lot_sinister: "média monta" })).toBeUndefined();
  });
});

describe("textos reais do Sodré", () => {
  const de = (descricao: string) =>
    raioX({ tipo: "extrajudicial", titulo: "Hilux", descricao, uf: "SP", fipeValor: 200000, lanceAtual: 1500, fotos: [{ url: "x" }] }, null, CONFIG_PADRAO, agora);
  it("IPVA pago e sem débitos: ficam com o vendedor, mesmo citando os débitos futuros", () => {
    for (const t of [
      "São José dos Pinhais/PR - IPVA 2026 PAGO - Caso haja necessidade de regularização do\r\nmotor, câmbio e chassi quanto as suas numerações,\r\nresponsabilidade de encargos por conta do comprador. -\r\nDemais condições de venda consultar o Edital. -\r\nQualquer débito gerado após a data da venda e retirada do bem pelo comprador, será de sua própria responsabilidade. - Licenciamento 2026/2027 e IPVA 2027 por conta do comprador.",
      "FUNCIONANDO. S/DEBITOS 2026. Transferência, LICENCIAMENTO e IPVA 2027 serão de responsabilidade e encargos do arrematante/comprador.",
    ]) expect(de(t).valores.debitos).toMatchObject({ ficam: false, fonte: "edital" });
  });
  it("alagado, depenado e chassi remarcado: não recomendado", () => {
    for (const t of ["Licenciamento e Ipva 2026 pago. Veículo de alagamento, não funciona.", "Cambio:Ausente Motor: Depenado", "PL_ Final 8 CHASSI REMARCADO Código Interno"])
      expect(de(t).veredito).toBe("nao_recomendado");
  });
  it("acha a cidade no texto e não chuta SP", () => {
    expect(localNoTexto("Rodovia Pedro Eroles, 555 - Cautera - Arujá - SP / CEP")).toEqual({ cidade: "Arujá", uf: "SP" });
    expect(localNoTexto("SIA Trecho 17 - Guará - 71200-222 - Brasília. responsavel")).toEqual({ cidade: "Brasília", uf: "DF" });
    expect(localNoTexto("Veículo no pátio")).toEqual({ uf: "?" });
  });
});

describe("limite de custo", () => {
  const carro: LoteRaioX = {
    tipo: "extrajudicial", titulo: "Gol", descricao: "IPVA 2026 pago", uf: "SP", fotos: [{ url: "x" }], taxas: 1500,
    data2aPraca: new Date("2027-01-10T14:00:00-03:00"), lanceMinimo2a: 20000, fipeValor: 50000,
  };
  const com = (lance: number, extra: Partial<LoteRaioX> = {}) => raioX({ ...carro, lanceAtual: lance, ...extra }, null, CONFIG_PADRAO, agora);

  it("o lance máximo, com todos os custos, cai exatamente no limite", () => {
    const { revenda, uso } = com(20000).valores.limites!;
    expect(com(revenda).valores.limites!.pctFipe).toBeCloseTo(65, 1);
    expect(com(uso).valores.limites!.pctFipe).toBeCloseTo(80, 1);
  });
  it("verde até o limite de revenda, amarelo até o de uso, vermelho acima", () => {
    const { revenda, uso } = com(20000).valores.limites!;
    expect(com(revenda).veredito).toBe("recomendado");
    expect(com(revenda + 500).veredito).toBe("atencao");
    expect(com(uso + 500).veredito).toBe("nao_recomendado");
  });
  it("não cobra processo nem usa a regra legal dos débitos do judicial", () => {
    const r = com(20000, { descricao: "Gol 1.0" });
    expect(r.riscos.some((x) => x.fonte === "processo")).toBe(false);
    expect(r.valores.debitos).toMatchObject({ ficam: true, fonte: "sem-info" });
    expect(r.valores.parcelamento).toBeNull();
  });
  it("carro fora de SP soma frete", () => {
    expect(com(20000, { uf: "PR" }).valores.custoTotal! - com(20000).valores.custoTotal!).toBe(CONFIG_PADRAO.extraFrete);
  });
});
