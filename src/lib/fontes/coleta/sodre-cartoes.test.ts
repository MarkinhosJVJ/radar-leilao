import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import type { CartaoSodre } from "./sodre";
import { cartoesValidos, comitenteNasLinhas, conectorJudicial, lerCartoesExtra } from "./sodre-cartoes";

const judiciais: CartaoSodre[] = JSON.parse(readFileSync(join(import.meta.dirname, "__fixtures__", "sodre-cards.json"), "utf8"));

// Cartão de banco/frota como a lista mostra (vendedor empresa, "outros locais").
const extra: CartaoSodre = {
  href: "https://leilao.sodresantoro.com.br/leilao/29344/lote/2843146/",
  texto:
    "Leilão 29344 - 0012\n512\nVOLKSWAGEN GOL MPI 22/23\nSEICO SERVIÇO INTERNACIONAL DE COMÉRCIO LTDA\n29/12/26 10:01\n2 dias\n\nLance atual (R$) - n*8\n\n19.500,00\n\nOUTROS LOCAIS\n-",
  foto: "https://photos.sodresantoro.com.br/veiculos/29344/2843146/foto.JPG?ims=916x",
};

describe("Sodré pelo navegador", () => {
  it("aceita só links de lote e fotos da própria Sodré", () => {
    const v = cartoesValidos([
      extra,
      { href: "https://golpe.example/leilao/1/lote/2/", texto: "x" },
      { href: "https://leilao.sodresantoro.com.br/leilao/1/lote/2/?utm=a", texto: "ok", foto: "https://outro.site/f.jpg" },
      "lixo",
    ]);
    expect(v.map((c) => c.href)).toEqual([extra.href, "https://leilao.sodresantoro.com.br/leilao/1/lote/2/"]);
    expect(v[1].foto).toBeUndefined();
  });

  it("judiciais seguem para o coletor de sempre", async () => {
    const lista = await conectorJudicial([...judiciais, extra]).listar();
    expect(lista.length).toBeGreaterThan(0);
    expect(lista.every((r) => r.judicial)).toBe(true);
    expect(lista.some((r) => r.idExterno === "sodre-2843146")).toBe(false);
  });

  it("banco e frota: título com ano completo, data, lance e vendedor do cartão", () => {
    const [c] = lerCartoesExtra([...judiciais, extra]);
    expect(c.resumo).toMatchObject({ idExterno: "sodre-2843146", titulo: "VOLKSWAGEN GOL MPI 2022/2023", extrajudicial: true, foraDeSP: true });
    expect(c.resumo.campos).toMatchObject({ anoFabricacao: 2022, anoModelo: 2023, lanceAtual: 19500, marca: "Volkswagen" });
    expect(c.resumo.campos?.data2aPraca?.toISOString()).toBe("2026-12-29T13:01:00.000Z");
    expect(c.comitente).toEqual({ origem: "frota", nome: "Seico Serviço Internacional de Comércio Ltda" });
  });

  it("vendedor só de linha curta com nome de empresa", () => {
    expect(comitenteNasLinhas(["29/12/26 10:01", "BANCO PAN S.A"])).toEqual({ origem: "banco", nome: "Banco Pan S.A" });
    expect(comitenteNasLinhas(["Lance atual (R$)", "OUTROS LOCAIS"])).toBeUndefined();
  });
});
