import { describe, expect, it } from "vitest";
import { CONFIG_PADRAO, raioX, type LoteRaioX } from "./index";
import { aceitaParcelamento, calcularValores, dataDoPreco, debitosFicamComArrematante, entraNoRadar, pracaAtual } from "./valores";

const agora = new Date("2026-12-20T12:00:00");

const base: LoteRaioX = {
  titulo: "Honda City EXL 2018",
  descricao: "Veículo Honda City EXL, placa final 3, ano 2018/2018, removido ao pátio do leiloeiro.",
  textoEdital:
    "Os débitos de IPVA e multas anteriores à arrematação sub-rogam-se no preço. Admite-se pagamento parcelado nos termos do art. 895 do CPC.",
  cidade: "São Paulo",
  uf: "SP",
  anoModelo: 2018,
  avaliacao: 60000,
  data1aPraca: new Date("2026-12-10T14:00:00"),
  lanceMinimo1a: 60000,
  data2aPraca: new Date("2027-01-10T14:00:00"),
  lanceMinimo2a: 36000,
  fipeValor: 70000,
  processo: "1005113-24.2014.8.26.0099",
};

const procOk = { status: "ok", situacao: "Em andamento", movimentacoes: [{ data: "10/12/2026", titulo: "Expedido edital de leilão" }] };

describe("praça atual", () => {
  it("2ª praça entre as datas", () => expect(pracaAtual(base, agora)).toBe("2a"));
  it("1ª praça antes da primeira data", () => expect(pracaAtual(base, new Date("2026-12-01"))).toBe("1a"));
  it("encerrado depois da segunda", () => expect(pracaAtual(base, new Date("2027-02-01"))).toBe("encerrado"));
  const sem1a: LoteRaioX = { ...base, data1aPraca: null, lanceMinimo1a: null };
  it("sem sinal de 1ª praça não chama de 2ª", () => {
    expect(pracaAtual(sem1a, agora)).toBe("unica");
    expect(calcularValores(sem1a, CONFIG_PADRAO, agora)).toMatchObject({ lanceBase: 36000, origemLance: "lance mínimo" });
    expect(pracaAtual({ ...sem1a, tipo: "extrajudicial" }, agora)).toBe("2a");
  });
  it("sem a data da 1ª, é 2ª quando o edital mostra que ela já passou", () => {
    const com = (textoEdital: string) => pracaAtual({ ...sem1a, textoEdital }, agora);
    expect(com("início da captação de lances para o 1º LEILÃO no dia\n11/11/2026 a partir das 13:00 horas, com encerramento dia 13/11/2026")).toBe("2a");
    expect(com("A primeira\npraça será encerrada no dia 02/12/2026, às 11h00")).toBe("2a");
    expect(com("1º LEILÃO no dia 18/12/2026, com encerramento dia 22/12/2026. 2º leilão 10/01/2027")).toBe("unica");
    expect(com("1ª praça: a designar. 2ª praça em 01/12/2026")).toBe("unica");
    expect(com("em primeiro leilão por valor não inferior ao da avaliação")).toBe("unica");
  });
});

describe("quais lotes entram no radar", () => {
  const so1a = (lance: number): LoteRaioX => ({
    ...base,
    data1aPraca: new Date("2027-01-26T14:00:00-03:00"),
    lanceMinimo1a: lance,
    data2aPraca: null,
    lanceMinimo2a: null,
    lanceAtual: null,
  });
  const entra = (l: LoteRaioX) => entraNoRadar(calcularValores(l, CONFIG_PADRAO, agora), CONFIG_PADRAO);
  it("2ª praça entra", () => expect(entra(base)).toBe(true));
  it("praça única entra", () =>
    expect(entra({ ...base, data1aPraca: null, lanceMinimo1a: null })).toBe(true));
  const antes = new Date("2026-12-01");
  const entraAntes = (l: LoteRaioX) => entraNoRadar(calcularValores(l, CONFIG_PADRAO, antes), CONFIG_PADRAO);
  // 1ª praça 60.000 + 5% + 850 = 63.850 -> 8,8% abaixo, mesmo com a 2ª barata já marcada
  it("1ª praça é medida pelo preço da 1ª, não da 2ª", () => {
    expect(entraAntes(base)).toBe(false);
    expect(entraAntes({ ...base, lanceMinimo1a: 45000 })).toBe(true);
  });
  it("1ª praça sem nenhum preço entra (não dá para medir)", () =>
    expect(entraAntes({ ...base, lanceMinimo1a: null, avaliacao: null })).toBe(true));
  // FIPE 70.000: lance 45.000 + 5% + 850 = 48.100 -> 31,3% abaixo da FIPE
  it("1ª praça sozinha com 30% ou mais abaixo da FIPE entra", () => expect(entra(so1a(45000))).toBe(true));
  // lance 50.000 + 5% + 850 = 53.350 -> 23,8% abaixo
  it("1ª praça sozinha com menos de 30% fica de fora", () => expect(entra(so1a(50000))).toBe(false));
  it("1ª praça sem FIPE entra (não descarta o que ainda não deu para medir)", () =>
    expect(entra({ ...so1a(50000), fipeValor: null })).toBe(true));
  it("o corte da 1ª praça segue a configuração", () => {
    const l = so1a(50000);
    const cfg = { ...CONFIG_PADRAO, desconto1aPracaPct: 20 };
    expect(entraNoRadar(calcularValores(l, cfg, agora), cfg)).toBe(true);
  });
  it("encerrado não entra", () =>
    expect(entraNoRadar(calcularValores(base, CONFIG_PADRAO, new Date("2027-03-01")), CONFIG_PADRAO)).toBe(false));
});

describe("preço e data da praça em que o carro está", () => {
  const em = (l: LoteRaioX, d: string) => {
    const v = calcularValores(l, CONFIG_PADRAO, new Date(d));
    return [v.lanceBase, v.origemLance, dataDoPreco(l, v)];
  };
  it("antes da 1ª, tudo da 1ª, mesmo com a 2ª marcada", () =>
    expect(em(base, "2026-12-01")).toEqual([60000, "lance mínimo da 1ª praça", base.data1aPraca]));
  it("depois da 1ª, tudo da 2ª", () =>
    expect(em(base, "2026-12-11")).toEqual([36000, "lance mínimo da 2ª praça", base.data2aPraca]));
  it("1ª sem mínimo usa a avaliação, nunca o preço da 2ª", () =>
    expect(em({ ...base, lanceMinimo1a: null, avaliacao: 62000 }, "2026-12-01")[0]).toBe(62000));
  it("não acusa preço vil da 2ª enquanto está na 1ª", () => {
    const ids = (d: string) => raioX({ ...base, lanceMinimo2a: 20000 }, procOk, CONFIG_PADRAO, new Date(d)).riscos.map((r) => r.id);
    expect(ids("2026-12-01")).not.toContain("preco-vil");
    expect(ids("2026-12-11")).toContain("preco-vil");
  });
});

describe("fotos", () => {
  it("avisa quando o leiloeiro não publicou fotos", () => {
    expect(raioX({ ...base, fotos: [] }, procOk, CONFIG_PADRAO, agora).riscos.map((r) => r.id)).toContain("sem-fotos");
    expect(raioX({ ...base, fotos: [{ url: "x.jpg" }] }, procOk, CONFIG_PADRAO, agora).riscos.map((r) => r.id)).not.toContain("sem-fotos");
  });
});

describe("valores", () => {
  const r = raioX(base, procOk, CONFIG_PADRAO, agora);
  it("usa o lance mínimo da 2ª praça", () => {
    expect(r.valores.lanceBase).toBe(36000);
    expect(r.valores.origemLance).toMatch(/2ª praça/);
  });
  it("soma comissão de 5% e custos estimados", () => {
    // 36000 + 1800 + 400 + 450
    expect(r.valores.custoTotal).toBe(38650);
  });
  it("calcula desconto sobre a FIPE já com custos", () => {
    expect(r.valores.descontoFipePct).toBeCloseTo(44.79, 1);
  });
  it("simula 25% de entrada e 30 parcelas", () => {
    expect(r.valores.parcelamento).toMatchObject({ aceita: true, entrada: 9000, parcela: 900, desembolsoInicial: 10800 });
  });
  it("estima a revenda", () => {
    // 70000*0,85 = 59500; lucro = 59500 - 38650 - 1000
    expect(r.valores.revenda?.lucro).toBe(19850);
  });
  it("débitos sub-rogados não ficam com o arrematante", () => expect(r.valores.debitosFicam).toBe(false));
  it("recomenda lote limpo com bom desconto", () => expect(r.veredito).toBe("recomendado"));
});

describe("riscos e veredito", () => {
  it("não recomenda leilão de direitos sobre veículo financiado", () => {
    const r = raioX(
      { ...base, descricao: "Direitos do executado sobre o veículo Ford Fusion, alienado fiduciariamente ao Banco X." },
      procOk,
      CONFIG_PADRAO,
      agora,
    );
    expect(r.veredito).toBe("nao_recomendado");
    expect(r.riscos.map((x) => x.id)).toEqual(expect.arrayContaining(["direitos", "alienacao"]));
    expect(r.resumo).toMatch(/riscos relevantes/);
  });

  it("não recomenda quando o processo mostra leilão suspenso", () => {
    const proc = { status: "ok", movimentacoes: [{ data: "15/12/2026", titulo: "Decisão", texto: "Suspendo o leilão designado." }] };
    expect(raioX(base, proc, CONFIG_PADRAO, agora).veredito).toBe("nao_recomendado");
  });

  it("pede atenção com embargos de terceiro", () => {
    const proc = { status: "ok", movimentacoes: [{ data: "01/12/2026", titulo: "Juntada de Embargos de Terceiro" }] };
    const r = raioX(base, proc, CONFIG_PADRAO, agora);
    expect(r.veredito).toBe("atencao");
    expect(r.riscos[0].id).toBe("embargos-terceiro");
  });

  it("ignora movimentações com mais de 2 anos", () => {
    const proc = { status: "ok", movimentacoes: [{ data: "01/12/2020", titulo: "Embargos de terceiro" }] };
    expect(raioX(base, proc, CONFIG_PADRAO, agora).riscos.some((r) => r.id === "embargos-terceiro")).toBe(false);
  });

  it("sucata é crítico, mas 'não é sucata' não", () => {
    expect(raioX({ ...base, descricao: "Vendido como sucata" }, procOk, CONFIG_PADRAO, agora).veredito).toBe("nao_recomendado");
    expect(raioX({ ...base, descricao: "Não é sucata, em bom estado" }, procOk, CONFIG_PADRAO, agora).veredito).toBe("recomendado");
  });

  it("ignora risco negado no texto", () => {
    const proc = {
      status: "ok",
      movimentacoes: [{ data: "10/12/2026", titulo: "Decisão", texto: "A parte executada, embora intimada, não apresentou impugnação aos laudos." }],
    };
    expect(raioX(base, proc, CONFIG_PADRAO, agora).riscos.some((r) => r.id === "impugnacao")).toBe(false);
    expect(raioX({ ...base, descricao: "Veículo sem sinistro, sem avarias." }, procOk, CONFIG_PADRAO, agora).riscos.map((r) => r.id)).not.toContain("sinistro");
  });

  it("sem número de processo pede atenção", () => {
    expect(raioX({ ...base, processo: null }, null, CONFIG_PADRAO, agora).veredito).toBe("atencao");
  });

  it("sem FIPE pede atenção", () => {
    expect(raioX({ ...base, fipeValor: null }, procOk, CONFIG_PADRAO, agora).veredito).toBe("atencao");
  });

  it("alerta preço vil abaixo de 50% da avaliação", () => {
    const r = raioX({ ...base, lanceMinimo2a: 25000 }, procOk, CONFIG_PADRAO, agora);
    expect(r.riscos.some((x) => x.id === "preco-vil")).toBe(true);
  });

  it("lance pretendido substitui o mínimo", () => {
    const r = raioX({ ...base, ajustes: { lancePretendido: 40000 } }, procOk, CONFIG_PADRAO, agora);
    expect(r.valores.lanceBase).toBe(40000);
  });

  it("nota maior para lote melhor", () => {
    const bom = raioX(base, procOk, CONFIG_PADRAO, agora).nota;
    const ruim = raioX({ ...base, descricao: "sem chave, avariado" }, procOk, CONFIG_PADRAO, agora).nota;
    expect(bom).toBeGreaterThan(ruim);
  });
});

describe("leitura do edital", () => {
  it("débitos por conta do arrematante", () => {
    expect(debitosFicamComArrematante("Eventuais débitos de IPVA e multas correrão por conta do arrematante.")).toBe(true);
    expect(debitosFicamComArrematante("O arrematante arcará com os débitos de licenciamento.")).toBe(true);
  });
  it("edital silencioso", () => expect(debitosFicamComArrematante("Lance mínimo de 50%.")).toBeNull());
  it("débitos citados no edital entram no custo quando ficam com você", () => {
    const v = calcularValores({ ...base, textoEdital: "Débitos de IPVA no valor de R$ 1.000,00 serão de responsabilidade do arrematante." }, CONFIG_PADRAO);
    expect(v.custos.some((c) => c.valor === 1000)).toBe(true);
  });
  it("parcelamento", () => {
    expect(aceitaParcelamento("Não será aceito pagamento parcelado.")).toBe(false);
    expect(aceitaParcelamento("Pagamento somente à vista.")).toBe(false);
    expect(aceitaParcelamento("Proposta de pagamento em até 30 parcelas.")).toBe(true);
  });
});

describe("direitos sobre o veículo", () => {
  it("'direitos sobre carro' é crítico e 'direitos (quitados)' é alto", async () => {
    const { riscosDoLote } = await import("./riscos");
    expect(riscosDoLote({ titulo: "Direitos sobre Carro Fiat Strada Freedom 2022/2022" } as never).map((r) => r.id)).toContain("direitos");
    const q = riscosDoLote({ titulo: "x", descricao: "DIREITOS (QUITADOS) DO VEÍCULO VW/GOL CL MC" } as never);
    expect(q.map((r) => r.id)).toEqual(expect.arrayContaining(["direitos-quitados"]));
    expect(q.map((r) => r.id)).not.toContain("direitos");
  });
});

describe("dá para confiar na conta", () => {
  const r = (l: Partial<LoteRaioX>, p: Parameters<typeof raioX>[1] = procOk) => raioX({ ...base, ...l }, p, CONFIG_PADRAO, agora);
  const ids = (x: ReturnType<typeof r>) => x.riscos.map((i) => i.id);

  it("pega as outras formas de vender só os direitos", () => {
    for (const titulo of ["Direitos do veículo Chevrolet S10 2013", "DIREITOS VEÍCULO GOL 2010", "Direitos de aquisição sobre o Fiat Uno", "Direitos do devedor fiduciante - Onix"])
      expect(r({ titulo }).veredito, titulo).toBe("nao_recomendado");
  });

  it("não confunde lado direito, nem outro lote do mesmo edital", () => {
    expect(ids(r({ descricao: "Parachoque danificado no lado direito do veículo." }))).not.toContain("direitos");
    expect(ids(r({ textoEdital: "Lote 001 - direitos do fiduciante - veículo Onix." }))).not.toContain("direitos");
  });

  it("avaliação menor que metade da FIPE não fica recomendada", () => {
    const x = r({ avaliacao: 5500, fipeValor: 48876, lanceMinimo2a: 3300 });
    expect(ids(x)).toContain("avaliacao-baixa");
    expect(x.veredito).toBe("atencao");
  });

  it("versão incerta só segura a recomendação quando muda a conta", () => {
    // Custo total 38.650. Com a versão de 45.000 sobra 14%: abaixo do mínimo de 20%.
    const decide = r({ fipeAuto: true, fipeMinimo: 45000, fipeMaximo: 80000 });
    expect(ids(decide)).toContain("versao-decide");
    expect(decide.veredito).toBe("atencao");
    const aguenta = r({ fipeAuto: true, fipeMinimo: 60000, fipeMaximo: 80000 });
    expect(ids(aguenta)).toContain("versao-incerta");
    expect(aguenta.veredito).toBe("recomendado");
    expect(ids(r({ fipeAuto: false, fipeMinimo: 45000, fipeMaximo: 80000 })).join()).not.toMatch(/versao/);
  });

  it("processo que foi para o eproc avisa, sem tratar como leilão cancelado", () => {
    const x = r({}, { ...procOk, situacao: "Migrado para o eproc em 07/10/2026" });
    expect(x.riscos.find((i) => i.id === "processo-migrado")?.curto).toContain("07/10/2026");
    expect(x.veredito).toBe("recomendado");
    expect(ids(r({}, { ...procOk, situacao: "Cancelado" }))).toContain("processo-cancelado");
  });
});
