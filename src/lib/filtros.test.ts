import { describe, expect, it } from "vitest";
import { CONFIG_PADRAO } from "@/lib/raiox";
import { alternar, aplicarFiltros, lerFiltros, opcoesDosFiltros, ordenar, SEM_INFO, urlFiltros, type LoteComRaioX } from "./filtros";

function item(id: number, veredito: string, leiloeiro: string | null, cidade: string | null, extra: { custo?: number; desconto?: number; ano?: number } = {}): LoteComRaioX {
  return {
    lote: { id, titulo: `Carro ${id}`, cidade, anoModelo: extra.ano ?? null, favorito: false } as never,
    leiloeiro,
    processo: null,
    raiox: {
      veredito,
      nota: id,
      valores: { praca: "2a", custoTotal: extra.custo ?? null, descontoFipePct: extra.desconto ?? null, parcelamento: null, revenda: null },
    } as never,
  };
}

const itens = [
  item(1, "recomendado", "Zuk", "Santos", { custo: 10000, desconto: 40, ano: 2015 }),
  item(2, "atencao", "Zuk", "Campinas", { custo: 30000, desconto: 10, ano: 2010 }),
  item(3, "atencao", "Mega", "Santos", { custo: 50000, desconto: 25, ano: 2020 }),
  item(4, "nao_recomendado", null, null),
];
const todos = { praca: "todos" };

describe("lerFiltros", () => {
  it("aceita várias opções repetidas ou separadas por vírgula", () => {
    const f = lerFiltros({ veredito: ["recomendado", "atencao,recomendado"], leiloeiro: "Zuk" });
    expect(f.veredito).toEqual(["recomendado", "atencao"]);
    expect(f.leiloeiro).toEqual(["Zuk"]);
    expect(f.praca).toBe("radar");
  });

  it("mantém vírgulas dentro do nome da cidade e ignora campos desconhecidos", () => {
    const f = lerFiltros({ cidade: ["Embu, SP"], qualquer: "x", q: "" });
    expect(f).toEqual({ cidade: ["Embu, SP"], praca: "radar" });
  });
});

describe("urlFiltros e alternar", () => {
  it("volta aos mesmos filtros e deixa os padrões de fora", () => {
    const f = { veredito: ["recomendado", "atencao"], praca: "radar", ordem: "nota", precoMax: "60000" };
    const url = urlFiltros(f);
    expect(url).toBe("/?veredito=recomendado&veredito=atencao&precoMax=60000");
    const sp = new URLSearchParams(url.slice(2));
    expect(lerFiltros({ veredito: sp.getAll("veredito"), precoMax: sp.get("precoMax") ?? undefined })).toEqual({ ...f, ordem: undefined });
  });

  it("liga e desliga uma opção sem mexer nas outras", () => {
    let f = alternar({ praca: "radar" }, "veredito", "atencao");
    f = alternar(f, "veredito", "recomendado");
    expect(f.veredito).toEqual(["atencao", "recomendado"]);
    f = alternar(alternar(f, "veredito", "atencao"), "veredito", "recomendado");
    expect(f.veredito).toBeUndefined();
    expect(urlFiltros(f)).toBe("/");
  });
});

describe("aplicarFiltros", () => {
  const ids = (l: LoteComRaioX[]) => l.map((i) => i.lote.id).sort();

  it("traz lotes de qualquer uma das opções escolhidas", () => {
    expect(ids(aplicarFiltros(itens, { ...todos, veredito: ["recomendado", "atencao"] }, CONFIG_PADRAO))).toEqual([1, 2, 3]);
  });

  it("combina filtros diferentes (precisa atender a todos)", () => {
    const f = { ...todos, veredito: ["atencao"], cidade: ["Santos"] };
    expect(ids(aplicarFiltros(itens, f, CONFIG_PADRAO))).toEqual([3]);
  });

  it("filtra por faixa de custo, desconto e ano", () => {
    expect(ids(aplicarFiltros(itens, { ...todos, precoMax: "30000" }, CONFIG_PADRAO))).toEqual([1, 2]);
    expect(ids(aplicarFiltros(itens, { ...todos, descontoMin: "20" }, CONFIG_PADRAO))).toEqual([1, 3]);
    expect(ids(aplicarFiltros(itens, { ...todos, anoMin: "2012" }, CONFIG_PADRAO))).toEqual([1, 3]);
  });

  it("encontra lotes sem leiloeiro pela opção de sem informação", () => {
    expect(ids(aplicarFiltros(itens, { ...todos, leiloeiro: [SEM_INFO] }, CONFIG_PADRAO))).toEqual([4]);
  });
});

describe("opcoesDosFiltros", () => {
  it("conta cada opção junto dos outros filtros, sem contar o próprio", () => {
    const o = opcoesDosFiltros(itens, { ...todos, veredito: ["atencao"], cidade: ["Santos"] }, CONFIG_PADRAO);
    // Veredito ignora a si mesmo, mas respeita a cidade: em Santos há 1 recomendado e 1 em atenção.
    expect(o.veredito.map((x) => [x.valor, x.qtd])).toEqual([["recomendado", 1], ["atencao", 1], ["nao_recomendado", 0]]);
    // Cidade ignora a si mesma, mas respeita o veredito "atenção".
    expect(o.cidade.map((x) => [x.valor, x.qtd])).toEqual([["Campinas", 1], ["Santos", 1]]);
    expect(o.leiloeiro.map((x) => [x.valor, x.qtd])).toEqual([["Mega", 1]]);
  });

  it("mantém na lista uma opção escolhida que não traz nenhum lote", () => {
    const o = opcoesDosFiltros(itens, { ...todos, leiloeiro: ["Outro"] }, CONFIG_PADRAO);
    expect(o.leiloeiro.find((x) => x.valor === "Outro")?.qtd).toBe(0);
  });
});

describe("ordenar", () => {
  it("ordena por menor custo deixando quem não tem custo por último", () => {
    expect(ordenar(itens, "preco").map((i) => i.lote.id)).toEqual([1, 2, 3, 4]);
  });
});
