import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { lerOfertaSuperbid, type OfertaSuperbid } from "./superbid";

const { offers } = JSON.parse(readFileSync(join(import.meta.dirname, "__fixtures__", "superbid-ofertas.json"), "utf8")) as {
  offers: OfertaSuperbid[];
};
const dia = (d?: Date) => d?.toISOString().slice(0, 10);

describe("Superbid", () => {
  it("lê a oferta judicial com as duas praças do pipeline, local e leiloeiro", () => {
    const l = lerOfertaSuperbid(offers[0])!;
    expect(l.idExterno).toBe("superbid-5112400");
    expect(l.url).toMatch(/^https:\/\/www\.superbid\.net\/oferta\/ford-fiesta-street-.*-5112400$/);
    expect(l.leiloeiro?.slug).toBe("rmoyses.com.br");
    expect(l.campos).toMatchObject({ cidade: "São Carlos", uf: "SP", lanceMinimo1a: 14111.79, lanceMinimo2a: 8467.07, avaliacao: 13551 });
    expect(dia(l.campos.data1aPraca)).toBe("2027-01-14");
    expect(dia(l.campos.data2aPraca)).toBe("2027-02-03");
    expect(l.fotos.length).toBeGreaterThan(0);
  });

  it("descarta imóvel na categoria de veículos", () => {
    expect(lerOfertaSuperbid(offers[1])).toBeUndefined();
  });

  it("praça única vale como 2ª", () => {
    const l = lerOfertaSuperbid(offers[2])!;
    expect(l.campos.data2aPraca).toBeInstanceOf(Date);
    expect(l.campos.uf).toBe("SP");
  });

  it("descarta oferta que não é judicial", () => {
    expect(lerOfertaSuperbid({ ...offers[0], auction: { ...offers[0].auction!, subMarketplaces: [{ subMarketplaceDesc: "GOV" }] } })).toBeUndefined();
  });
});
