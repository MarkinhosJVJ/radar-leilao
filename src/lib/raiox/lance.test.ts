import { describe, expect, it } from "vitest";
import { CONFIG_PADRAO, dataDoPreco, raioX, type LoteRaioX } from "./index";
import { lanceParaRevender, lerReais, seArrematarPor } from "./lance";

const agora = new Date("2026-12-20T12:00:00");
const judicial: LoteRaioX = {
  titulo: "Honda City EXL 2018",
  descricao: "Veículo Honda City EXL, ano 2018/2018, removido ao pátio do leiloeiro.",
  textoEdital: "Os débitos de IPVA e multas anteriores à arrematação sub-rogam-se no preço.",
  cidade: "São Paulo",
  uf: "SP",
  anoModelo: 2018,
  data2aPraca: new Date("2027-01-10T14:00:00"),
  lanceMinimo2a: 36000,
  fipeValor: 70000,
  processo: "1005113-24.2014.8.26.0099",
  fotos: [{ url: "x" }],
};
const rx = (l: Partial<LoteRaioX>, cfg = CONFIG_PADRAO) => raioX({ ...judicial, ...l }, { status: "ok", movimentacoes: [{ data: "10/12/2026", titulo: "Edital" }] }, cfg, agora);

describe("lance máximo", () => {
  it("dá o lucro pedido quando o martelo bate exatamente nele", () => {
    const e = { venda: 60000, fipe: 70000, comissaoPct: 5, remocao: 400, consertos: 3000, debitos: 500, outros: 450, lucroPct: 20, usoPct: 80 };
    const { lance, gastoMaximo } = lanceParaRevender(e);
    expect(gastoMaximo).toBe(50000);
    const r = seArrematarPor(lance, e);
    expect(r.retornoPct).toBeGreaterThanOrEqual(20);
    expect(r.retornoPct).toBeLessThan(20.01);
    expect(seArrematarPor(lance + 1, e).retornoPct).toBeLessThan(20);
  });
  it("nunca fica negativo", () => {
    expect(lanceParaRevender({ venda: 3000, fipe: 3500, comissaoPct: 5, remocao: 400, consertos: 5000, debitos: 0, outros: 450, lucroPct: 15, usoPct: 80 }).lance).toBe(0);
  });
  it("aparece no judicial, com mais lucro exigido quando há risco alto", () => {
    const limpo = rx({});
    expect(limpo.riscos.filter((r) => r.nivel === "alto" || r.nivel === "critico")).toEqual([]);
    expect(limpo.teto.entrada.lucroPct).toBe(15);
    // 59500 / 1,15 = 51739; menos 400 + 450 + 1000, dividido por 1,05
    expect(limpo.teto.revenda).toBe(Math.floor((59500 / 1.15 - 1850) / 1.05));
    const sinistro = rx({ descricao: `${judicial.descricao} Veículo com sinistro de média monta.` });
    expect(sinistro.teto.entrada.lucroPct).toBeGreaterThan(15);
    expect(sinistro.teto.revenda!).toBeLessThan(limpo.teto.revenda!);
  });
  it("no banco e na venda direta bate com os limites sobre a FIPE", () => {
    for (const l of [{ tipo: "extrajudicial" }, { tipo: "direta", fonte: "guari" }]) {
      const r = rx({ ...l, processo: null });
      expect(Math.abs(r.teto.revenda! - r.valores.limites!.revenda)).toBeLessThanOrEqual(5);
      expect(Math.abs(r.teto.uso! - r.valores.limites!.uso)).toBeLessThanOrEqual(5);
    }
  });
  it("usa os números que você salvou", () => {
    const padrao = rx({});
    const r = rx({ ajustes: { consertos: 6000, lucroPct: 30, vendaEstimada: 55000 } });
    expect(r.teto.entrada).toMatchObject({ consertos: 6000, lucroPct: 30, venda: 55000 });
    expect(r.teto.revenda!).toBeLessThan(padrao.teto.revenda!);
    expect(r.valores.revenda!.lucro).toBe(55000 - r.valores.custoTotal!);
    // O conserto orçado entra no "com tudo".
    expect(r.valores.custoTotal).toBe(padrao.valores.custoTotal! + 6000);
  });
  it("lance menor que o mínimo da 1ª praça vai para a data da 2ª", () => {
    const datas = { data1aPraca: new Date("2027-01-02T14:00:00"), lanceMinimo1a: 60000 };
    const data = (lancePretendido: number) => {
      const l = { ...judicial, ...datas, ajustes: { lancePretendido } };
      return dataDoPreco(l, rx(l).valores);
    };
    expect(data(40000)).toEqual(judicial.data2aPraca);
    expect(data(61000)).toEqual(datas.data1aPraca);
  });
  it("sem FIPE não inventa limite, mas aceita a venda que você estimou", () => {
    expect(rx({ fipeValor: null }).teto).toMatchObject({ revenda: null, uso: null });
    const r = rx({ fipeValor: null, ajustes: { vendaEstimada: 40000 } });
    expect(r.teto.revenda).toBeGreaterThan(0);
    expect(r.teto.uso).toBeNull();
  });
  it("lê valores do jeito que se escreve no Brasil", () => {
    expect([lerReais("12.500"), lerReais("R$ 1.234.567"), lerReais("12.500,50"), lerReais("900"), lerReais("900.5"), lerReais(""), lerReais("abc")]).toEqual([12500, 1234567, 12500.5, 900, 900.5, null, null]);
  });
});
