import { describe, expect, it } from "vitest";
import { CONFIG_PADRAO, raioX, type LoteRaioX } from "./index";
import { conferenciaAutomatica } from "./conferencia";

const agora = new Date("2026-12-20T12:00:00");
const lote: LoteRaioX & { fonte: string; url: string; placa: string } = {
  titulo: "Honda City EXL 2018",
  descricao: "Veículo removido ao pátio do leiloeiro.",
  textoEdital: "Os débitos de IPVA sub-rogam-se no preço. Admite-se pagamento parcelado nos termos do art. 895 do CPC.",
  data1aPraca: new Date("2026-12-10T14:00:00"),
  lanceMinimo1a: 60000,
  data2aPraca: new Date("2027-01-10T14:00:00"),
  lanceMinimo2a: 36000,
  avaliacao: 60000,
  fipeValor: 70000,
  processo: "1005113-24.2014.8.26.0099",
  fotos: [{ url: "https://x/1.jpg" }],
  fonte: "mega",
  url: "https://www.megaleiloes.com.br/lote/1",
  placa: "ABC1D23",
};
const proc = { status: "ok", movimentacoes: [{ data: "10/12/2026", titulo: "Expedido edital de leilão" }] };

describe("conferência automática", () => {
  const conf = (l: typeof lote, cfg = CONFIG_PADRAO) =>
    conferenciaAutomatica({ lote: l, raiox: raioX(l, proc, cfg, agora), processo: proc, leiloeiro: { nome: "Mega Leilões", site: "https://www.megaleiloes.com.br" }, cfg });

  it("confere sozinho site, edital, IPVA e processo", () => {
    const c = conf(lote);
    expect(c["leiloeiro-oficial"].status).toBe("ok");
    expect(c["edital-lido"].status).toBe("ok");
    expect(c["edital-lido"].texto).toContain("saem do preço");
    expect(c.ipva.status).toBe("ok");
    expect(c["processo-lido"].status).toBe("ok");
    expect(c.visita.status).toBe("voce");
  });
  it("débitos por sua conta: IPVA precisa de você", () => {
    const c = conf({ ...lote, textoEdital: "Débitos de IPVA no valor de R$ 900,00 serão de responsabilidade do arrematante." });
    expect(c.ipva.status).toBe("voce");
    expect(c.ipva.texto).toContain("900");
  });
  it("dinheiro: compara com o que você tem", () => {
    expect(conf(lote, { ...CONFIG_PADRAO, entradaDisponivel: 50000 }).dinheiro.status).toBe("ok");
    expect(conf(lote, { ...CONFIG_PADRAO, entradaDisponivel: 1000 }).dinheiro.status).toBe("problema");
  });
});
