import { describe, expect, it } from "vitest";
import { analisarDebitos, valorDosDebitos } from "./debitos";

// Trechos reais de editais (Sodré, Zuk, Grupo Lance, Mega).
const SODRE =
  "6) No caso de bens móveis, arcará o arrematante com todos os custos e ônus para sua remoção, desmontagem, transporte e transferência de titularidade, se for o caso, excetuando-se os eventuais débitos incidentes sobre o próprio bem, especialmente os tributários e fiscais, que serão sub-rogados no valor do lance, dada a natureza originária da aquisição mediante leilão.\n(ii) Foram localizados débitos de ordem tributária sobre o veículo, no importe aproximado de R$ 920,27 (novembro/2026).";
const ZUK =
  "DÉBITOS: Constam débitos de Licenciamento no valor de R$1.318,71 até 31/10/2026.\n3 - DÉBITO EXEQUENDO - R$ 202.415,10.\n10 - DÉBITOS e OBRIGAÇÕES DO ARREMATANTE - Eventuais débitos de IPVA/DPVAT/Licenciamento/Multas que recaiam sobre o(s) veículo(s) serão de responsabilidade do arrematante.";
const LANCE =
  "DÉBITOS: Os créditos que recaem sobre o bem, inclusive os de natureza propter rem, sub-rogam-se sobre o respectivo preço, não devendo o arrematante arcar com nenhum outro valor além do preço da aquisição, nos termos do art. 908, §1º, do CPC.";
const MEGA =
  "DOS DÉBITOS – Os débitos de IPVA e demais taxas e impostos que serão sub-rogados no valor da arrematação nos termos do Art.130 do CTN. Consta no site da Secretaria da Fazenda débitos vinculados ao veículo no valor total R$ 3.375,85 (24/09/2026), e constam débitos inscritos na dívida ativa valor total de R$ 1.200,00. DÉBITO DO PROCESSO: R$ 18.000,00.";

describe("débitos", () => {
  it("Sodré: exceção da sub-rogação vale mais que o 'arcará o arrematante'", () => {
    const d = analisarDebitos({ textoEdital: SODRE });
    expect(d).toMatchObject({ ficam: false, fonte: "edital", valor: 920.27 });
  });
  it("Zuk: ficam com o arrematante, sem contar a dívida do processo", () => {
    const d = analisarDebitos({ textoEdital: ZUK });
    expect(d).toMatchObject({ ficam: true, fonte: "edital", valor: 1318.71 });
  });
  it("Grupo Lance: sub-rogam", () => expect(analisarDebitos({ textoEdital: LANCE }).ficam).toBe(false));
  it("Mega: soma os débitos do carro e ignora o do processo", () => {
    expect(valorDosDebitos(MEGA).valor).toBe(4575.85);
    expect(analisarDebitos({ textoEdital: MEGA }).ficam).toBe(false);
  });
  it("edital calado: regra legal (não ficam)", () => {
    const d = analisarDebitos({ textoEdital: "Lance mínimo de 50% da avaliação.", descricao: "VW Gol 2015" });
    expect(d).toMatchObject({ ficam: false, fonte: "lei", editalLido: true, valor: null });
  });
  it("o que você marcou vale mais que o edital", () => {
    const d = analisarDebitos({ textoEdital: LANCE, ajustes: { debitosFicam: true, debitos: 500 } });
    expect(d).toMatchObject({ ficam: true, fonte: "voce", valor: 500 });
  });
});
