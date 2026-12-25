import { describe, expect, it } from "vitest";
import type { LoteComRaioX } from "@/lib/filtros";
import { avisosDeAgora, enderecoDeAvisoValido } from "./regras";

const agora = new Date("2026-12-25T10:00:00-03:00");
const em = (h: number) => new Date(agora.getTime() + h * 3_600_000);
const item = (o: { id?: number; fim?: Date | null; favorito?: boolean; situacao?: string; lance?: number | null; teto?: number | null; veredito?: string; novo?: boolean; d1?: Date } = {}) =>
  ({
    novo: o.novo ?? false,
    lote: { id: o.id ?? 1, titulo: "Gol 2018", marca: "Volkswagen", modelo: "Gol", anoModelo: 2018, tipo: "judicial", situacao: o.situacao ?? "aberto", favorito: o.favorito ?? true, data2aPraca: o.fim === undefined ? em(5) : o.fim, data1aPraca: o.d1 ?? null, lanceAtual: o.lance ?? null, criadoEm: em(-3) },
    raiox: { veredito: o.veredito ?? "atencao", teto: { revenda: o.teto ?? 20000, uso: 25000 }, valores: { praca: "2a", origemLance: o.lance ? "lance atual" : "lance mínimo da 2ª praça", custoTotal: 15000, descontoFipePct: 40 } },
  }) as unknown as LoteComRaioX;
const rodar = (itens: LoteComRaioX[], ja: string[] = [], quando = agora) => avisosDeAgora(itens, new Set(ja), quando);

describe("avisos", () => {
  it("avisa um dia antes e na última hora, uma vez cada", () => {
    const [a] = rodar([item()]);
    expect(a).toMatchObject({ url: "/lote/1", texto: expect.stringMatching(/hoje às 15h.*R\$\s20\.000/) });
    expect(rodar([item()], a.chaves)).toEqual([]);
    const [h] = rodar([item({ fim: em(0.7) })], []);
    expect(h.titulo).toContain("menos de 1 hora");
    // O de 1 hora já dispensa o de um dia.
    expect(rodar([item({ fim: em(0.7) })], h.chaves)).toEqual([]);
  });
  it("não avisa de quem está longe, já passou, não é favorito ou não está aberto", () => {
    expect(rodar([item({ fim: em(30) }), item({ fim: em(-1) }), item({ favorito: false }), item({ situacao: "arrematado" }), item({ fim: null })])).toEqual([]);
  });
  it("de madrugada só manda o de última hora", () => {
    const noite = new Date("2026-12-25T03:00:00-03:00");
    const f = (h: number) => new Date(noite.getTime() + h * 3_600_000);
    expect(rodar([item({ fim: f(10) })], [], noite)).toEqual([]);
    expect(rodar([item({ fim: f(0.5) })], [], noite)).toHaveLength(1);
  });
  it("avisa quando o lance passa do limite", () => {
    expect(rodar([item({ fim: em(48), lance: 21000 })])).toMatchObject([{ titulo: expect.stringContaining("Passou do seu limite") }]);
    expect(rodar([item({ fim: em(48), lance: 19000 })])).toEqual([]);
  });
  it("junta os carros novos recomendados num aviso só", () => {
    const n = (id: number) => item({ id, fim: em(72), favorito: false, novo: true, veredito: "recomendado" });
    const [a, ...resto] = rodar([n(1), n(2), n(3), n(4)]);
    expect(resto).toEqual([]);
    expect(a.titulo).toBe("4 carros recomendados");
    expect(rodar([n(1), n(2), n(3), n(4)], a.chaves)).toEqual([]);
    expect(rodar([n(9)])[0].url).toBe("/lote/9");
  });
  it("avisa quando o carro passa para a 2ª praça e fica recomendado, uma vez só", () => {
    const v = (d1: Date, veredito = "recomendado") => item({ fim: em(400), favorito: false, d1, veredito });
    const [a] = rodar([v(em(-3))]);
    expect(a.titulo).toContain("Carro recomendado");
    expect(rodar([v(em(-3))], a.chaves)).toEqual([]);
    expect(rodar([v(em(-60)), v(em(-3), "atencao")])).toEqual([]);
  });
});

describe("endereço de aviso", () => {
  it("aceita só os serviços dos navegadores", () => {
    for (const ok of ["https://fcm.googleapis.com/fcm/send/abc", "https://web.push.apple.com/Qabc", "https://updates.push.services.mozilla.com/wpush/v2/x", "https://wns2-by3p.notify.windows.com/w/?token=x"]) expect(enderecoDeAvisoValido(ok)).toBe(true);
    for (const ruim of ["http://fcm.googleapis.com/x", "https://fcm.googleapis.com.golpe.com/x", "https://169.254.169.254/", "https://golpe-push.apple.com.br/", "https://a@fcm.googleapis.com/x", "https://fcm.googleapis.com:8443/x", "", null]) expect(enderecoDeAvisoValido(ruim)).toBe(false);
  });
});
