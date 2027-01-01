import { describe, expect, it } from "vitest";
import { arquivoAgenda, linkGoogleAgenda, linkWhatsApp } from "./agenda";
import { resumirParecidos } from "./lances-resumo";

const c = { id: 7, titulo: "Leilão: Gol, 2018; completo", quando: new Date("2027-01-10T14:00:00-03:00"), detalhes: "Lance: R$ 10.000\nLance no máximo: R$ 15.000 para revender, contando tudo o que você vai gastar com ele", local: "São Paulo, SP", link: "https://exemplo.com/lote/1?a=1&b=2" };

describe("agenda", () => {
  it("manda a hora certa para o Google", () => {
    const u = new URL(linkGoogleAgenda(c));
    expect(u.origin).toBe("https://calendar.google.com");
    expect(u.searchParams.get("dates")).toBe("20270110T170000Z/20270110T180000Z");
    expect(u.searchParams.get("details")).toContain(c.link);
  });
  it("gera um arquivo válido, com dois lembretes e linhas curtas", () => {
    const f = arquivoAgenda(c, new Date("2026-12-25T00:00:00Z"));
    expect(f).toContain("DTSTART:20270110T170000Z\r\n");
    expect(f).toContain("SUMMARY:Leilão: Gol\\, 2018\\; completo");
    expect(f.match(/BEGIN:VALARM/g)).toHaveLength(2);
    expect(f.split("\r\n").every((l) => new TextEncoder().encode(l).length <= 75)).toBe(true);
    expect(f.replace(/\r\n /g, "")).toContain("contando tudo o que você vai gastar com ele\\nhttps://exemplo.com/lote/1?a=1&b=2");
  });
  it("não deixa o texto quebrar o link do WhatsApp", () => {
    expect(new URL(linkWhatsApp("A & B\n#1")).searchParams.get("text")).toBe("A & B\n#1");
  });
});

describe("lances de carros parecidos", () => {
  const d = (s: string) => new Date(s);
  it("usa só o maior lance de cada leilão e o valor do meio", () => {
    const l = (loteId: number, valor: number, dia = "2026-12-01") => ({ loteId, valor, dataLeilao: d(dia), fipe: 40000 });
    expect(resumirParecidos([l(1, 5000), l(1, 20000), l(2, 10000), l(3, 30000)])).toEqual({ qtd: 3, mediana: 20000, pctFipe: 50, finais: 0 });
    // O mesmo carro em dois leilões conta duas vezes.
    expect(resumirParecidos([l(1, 10000), l(1, 20000, "2026-12-20")])).toMatchObject({ qtd: 2, mediana: 15000 });
    expect(resumirParecidos([])).toBeNull();
  });
  it("o preço final informado vale no lugar do último lance do último leilão", () => {
    const l = (loteId: number, valor: number, dia: string, final?: number) => ({ loteId, valor, dataLeilao: d(dia), fipe: 50000, final });
    const r = resumirParecidos([l(1, 19500, "2026-12-29", 31000), l(2, 30000, "2026-12-20")]);
    expect(r).toEqual({ qtd: 2, mediana: 30500, pctFipe: 61, finais: 1 });
    // Leilão anterior do mesmo carro continua com o lance visto.
    expect(resumirParecidos([l(1, 9000, "2026-11-01", 31000), l(1, 19500, "2026-12-29", 31000)])).toMatchObject({ qtd: 2, mediana: 20000, finais: 1 });
  });
});
