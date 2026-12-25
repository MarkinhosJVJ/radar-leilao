import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { ehTJSP, extrairNumeroCNJ, lerMovimentacoes, lerPaginaProcesso, situacaoReal } from "./esaj";

const fx = (n: string) => readFileSync(path.join(import.meta.dirname, "__fixtures__", n), "utf8");

describe("número CNJ", () => {
  it("extrai de texto livre", () => {
    expect(extrairNumeroCNJ("Processo nº 1005113-24.2014.8.26.0099 - 1ª Vara")).toBe("1005113-24.2014.8.26.0099");
    expect(extrairNumeroCNJ("autos 10051132420148260099")).toBe("1005113-24.2014.8.26.0099");
    expect(extrairNumeroCNJ("sem número")).toBeNull();
  });
  it("reconhece TJSP", () => {
    expect(ehTJSP("1005113-24.2014.8.26.0099")).toBe(true);
    expect(ehTJSP("0001234-56.2020.5.02.0001")).toBe(false);
  });
});

describe("página do processo", () => {
  const r = lerPaginaProcesso(fx("esaj-show.html"), "1005113-24.2014.8.26.0099");
  it("lê dados principais", () => {
    expect(r).toMatchObject({
      status: "ok",
      codigoEsaj: "2R0000QOV0000",
      classe: "Execução de Título Extrajudicial",
      foro: "Foro de Bragança Paulista",
      vara: "1ª Vara Cível",
    });
  });
  it("lê partes sem os advogados", () => {
    expect(r.partes[0]).toEqual({ tipo: "Exeqte", nome: "Adgm Banco Securitizadora de Crédito S/A" });
  });
  it("reconhece processo inexistente", () => {
    expect(lerPaginaProcesso("<p>Não existem informações disponíveis para os parâmetros informados.</p>", "x").status).toBe(
      "nao_encontrado",
    );
  });
});

describe("movimentações", () => {
  const r = lerMovimentacoes(fx("esaj-mov.html"));
  it("lê linhas e cursor", () => {
    expect(r.movimentacoes.length).toBe(5);
    expect(r.movimentacoes[0]).toMatchObject({ data: "03/12/2026", titulo: "Petição Juntada" });
    expect(r.cursor).toBeTruthy();
  });
});

describe("incidente (cumprimento de sentença)", () => {
  const n = "0000555-81.2019.8.26.0315";
  it("lê a página pública, mesmo com a janela de senha citando segredo de justiça", () => {
    expect(lerPaginaProcesso(fx("esaj-incidente.html"), n)).toMatchObject({
      status: "ok",
      codigoEsaj: "8R00010J30000",
      classe: "Cumprimento de sentença",
      foro: "Foro de Laranjal Paulista",
      vara: "1ª Vara",
      situacao: "Cancelado",
      partes: [{ tipo: "Exeqte", nome: "Parte Um" }],
    });
  });
  it("continua marcando segredo quando a página não traz dados", () => {
    expect(lerPaginaProcesso("<p>acessar processo em segredo de justiça</p>", n).status).toBe("segredo");
  });
  it("'Cancelado' com migração é processo que foi para o eproc", () => {
    const mov = [{ data: "07/10/2026", titulo: "Remetidos os autos em razão de migração para outro sistema" }];
    expect(situacaoReal("Cancelado, Tramitação prioritária", mov)).toBe("Migrado para o eproc em 07/10/2026, Tramitação prioritária");
    expect(situacaoReal("Cancelado", [])).toBe("Cancelado");
  });
});
