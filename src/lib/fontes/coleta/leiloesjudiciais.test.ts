import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { datasDoLoteLJ, lerItemLJ, type ItemLJ } from "./leiloesjudiciais";

const { items } = JSON.parse(readFileSync(join(import.meta.dirname, "__fixtures__", "leiloesjudiciais-lotes.json"), "utf8")) as {
  items: ItemLJ[];
};
const dia = (d?: Date) => d?.toISOString().slice(0, 10);

describe("Leilões Judiciais (portal)", () => {
  it("lê o lote judicial com lances das duas praças, processo e leiloeiro de verdade", () => {
    const l = lerItemLJ(items[0])!;
    expect(l.idExterno).toBe("lj-231119");
    expect(l.url).toBe("https://www.leiloesjudiciais.com.br/lote/103565/231119");
    expect(l.titulo).toBe("I/LR Evoque Pure P5D - 11/12");
    expect(l.leiloeiro?.slug).toBe("rigolonleiloes.com.br");
    expect(l.campos).toMatchObject({ cidade: "Novo Horizonte", uf: "SP", lanceMinimo1a: 74000, lanceMinimo2a: 37000 });
    expect(l.campos.processo).toMatch(/^\d{7}-\d{2}\.\d{4}\.8\.26\.\d{4}$/);
  });

  it("descarta leilão do Detran", () => {
    expect(lerItemLJ(items[1])).toBeUndefined();
  });

  it("leilão unificado do TRT entra, com o lance único como 2ª praça", () => {
    const l = lerItemLJ(items[2])!;
    expect(l.campos.lanceMinimo1a).toBeUndefined();
    expect(l.campos.lanceMinimo2a).toBe(36000);
    expect(l.campos.vara).toMatch(/TRT/);
  });

  it("lê as datas de encerramento da página do lote", () => {
    const html = `<div><span>1º </span><span>Encerramento</span><b>-</b><span>05/02/2027 13:00</span>
      <span>2º </span><span>Encerramento</span><b>-</b><span>26/02/2027 13:00</span></div>`;
    const d = datasDoLoteLJ(html);
    expect(dia(d.data1aPraca)).toBe("2027-02-05");
    expect(dia(d.data2aPraca)).toBe("2027-02-26");
  });
});
