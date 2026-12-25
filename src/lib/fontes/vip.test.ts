import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { scriptVip } from "@/components/FavoritoNavegador";
import { lerLoteVip, urlDoVip } from "./vip";

const html = readFileSync(join(import.meta.dirname, "coleta", "__fixtures__", "vip-lote.html"), "utf8");
const URL_LOTE = "https://www.leilaovip.com.br/evento/anuncio/bmw-modelo-118i-ua31-ano-1112-25156";
const dia = (d?: Date) => d?.toISOString().slice(0, 10);

describe("Leilão VIP", () => {
  it("aceita só páginas de lote do leilaovip.com.br", () => {
    expect(urlDoVip(URL_LOTE)).toBe(true);
    expect(urlDoVip("https://www.leilaovip.com.br/pesquisa/index")).toBe(false);
    expect(urlDoVip("https://leilaovip.com.br.golpe.com/evento/anuncio/x-1")).toBe(false);
    expect(urlDoVip("http://www.leilaovip.com.br/evento/anuncio/x-1")).toBe(false);
  });

  it("lê o lote judicial", () => {
    const l = lerLoteVip(URL_LOTE, html)!;
    expect(l.idExterno).toBe("vip-25156");
    expect(l.titulo).toBe("BMW 118I UA31 2011/2012");
    expect(l.campos).toMatchObject({
      processo: "0014260-65.2022.8.26.0114",
      cidade: "Campinas",
      uf: "SP",
      avaliacao: 54193,
      lanceMinimo1a: 54193,
      lanceMinimo2a: 32515.8,
    });
    expect(dia(l.campos.data2aPraca)).toBe("2027-01-27");
    expect(l.fotos).toEqual(["https://armazupleilaovipprd-uploads-publico.leilaovip.com.br/f1cd6db9.jpg"]);
    expect(l.editalUrl).toMatch(/ae7b6f33\.pdf$/);
    expect(l.descricao).toMatch(/débitos fiscais/i);
    expect(l.descricao).not.toMatch(/procedimento pós arrematação/);
  });

  it("lê o leilão único (bloco Data)", () => {
    const unico = html
      .replace("<div>1º Leilão</div><div>07/01/2027 14:45</div><div>R$ 54.193,00</div>", "")
      .replace("<div>2º Leilão</div>", "<div>Data</div>");
    const l = lerLoteVip(URL_LOTE, unico)!;
    expect(l.campos.lanceMinimo1a).toBeUndefined();
    expect(l.campos).toMatchObject({ lanceMinimo2a: 32515.8, avaliacao: 54193 });
    expect(dia(l.campos.data2aPraca)).toBe("2027-01-27");
  });

  it("descarta lote que não é judicial", () => {
    expect(lerLoteVip(URL_LOTE, html.replace("Judicial</li>", "Extrajudicial</li>"))).toBeNull();
  });

  it("monta o favorito como javascript válido", () => {
    const s = scriptVip("https://radar.exemplo", "chave-de-teste");
    expect(s.startsWith("javascript:")).toBe(true);
    expect(() => new Function(decodeURIComponent(s.slice("javascript:".length)))).not.toThrow();
  });
});
