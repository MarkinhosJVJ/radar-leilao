import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { dataSishp, lerLeilaoSishp, lerLoteSishp } from "./sishp";

const ler = (n: string) => readFileSync(join(import.meta.dirname, "__fixtures__", n), "utf8");
const BASE = "https://www.lancetotal.com.br/leilao.php?idLeilao=1199";
const dia = (d?: Date) => d?.toISOString().slice(0, 16);

describe("plataforma sishp (Lance Total e outros)", () => {
  it("lê datas no formato do site", () => {
    expect(dia(dataSishp("11/Dez/2026, a partir das 16h00"))).toBe("2026-12-11T19:00");
    expect(dia(dataSishp("12/01/2027 a partir das 16:00:00"))).toBe("2027-01-12T19:00");
  });

  it("página do leilão: judicial, lote de veículo com as duas praças", () => {
    const l = lerLeilaoSishp(ler("sishp-leilao.html"), BASE);
    expect(l.judicial).toBe(true);
    expect(l.lotes).toHaveLength(1);
    const r = l.lotes[0];
    expect(r.idExterno).toBe("103842");
    expect(r.url).toBe("https://www.lancetotal.com.br/lote.php?idLote=103842");
    expect(r.campos).toMatchObject({ avaliacao: 30612.96, lanceMinimo1a: 30612.96, lanceMinimo2a: 15306.48 });
    expect(dia(r.campos?.data1aPraca)).toBe("2026-12-11T19:00");
    expect(dia(r.campos?.data2aPraca)).toBe("2027-01-12T19:00");
  });

  it("página do lote: processo, vara, cidade e título", () => {
    const [r] = lerLeilaoSishp(ler("sishp-leilao.html"), BASE).lotes;
    const l = lerLoteSishp(ler("sishp-lote.html"), r, "https://www.lancetotal.com.br/lote.php?idLote=103842");
    expect(l.titulo).toBe("Citroen/C3 GLX, SONORA 1.4 Flex 8v 5p");
    expect(l.campos).toMatchObject({ processo: "0000742-18.2021.8.26.0704", cidade: "São Paulo", uf: "SP", lanceMinimo2a: 15306.48 });
    expect(l.campos.vara).toMatch(/BUTANT/);
  });
});
