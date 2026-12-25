import { describe, expect, it } from "vitest";
import { fotosDoCarro, tituloLimpo } from "./titulo";

describe("nome do carro", () => {
  it("limpa o que o leiloeiro escreveu", () => {
    expect(tituloLimpo({ titulo: "LOTE 02 | GM ASTRA HB 4P ADVANTAGE 2010", marca: "Chevrolet", modelo: "ASTRA HB 4P ADVANTAGE", anoModelo: 2010 })).toBe("Chevrolet Astra HB 4P Advantage 2010");
    expect(tituloLimpo({ titulo: "x", marca: "Renault", modelo: "SANDERO AUTH 10", anoModelo: 2017 })).toBe("Renault Sandero Auth 10 2017");
    expect(tituloLimpo({ titulo: "x", marca: "Chevrolet", modelo: "Onix 1.0MT LT", anoModelo: 2015 })).toBe("Chevrolet Onix 1.0MT LT 2015");
  });
  it("nome curto não é sigla", () => {
    expect(tituloLimpo({ titulo: "x", marca: "Volkswagen", modelo: "GOL CL MC", anoModelo: 2015 })).toBe("Volkswagen Gol CL MC 2015");
  });
  it("usa o título quando o modelo lido não serve", () => {
    expect(tituloLimpo({ titulo: "Veículo VW/SPACEFOX, prata", marca: "Volkswagen", modelo: "I", anoModelo: 2012 })).toBe("VW/Spacefox, prata 2012");
    expect(tituloLimpo({ titulo: "Carro Fiat Uno 2008", anoModelo: 2008 })).toBe("Fiat Uno 2008");
  });
  it("tira logo e link quebrado das fotos", () => {
    const u = (url: string) => ({ url });
    expect(fotosDoCarro([u("https://photos.sodresantoro."), u("https://x.com.br/comitentes/a.png"), u("https://x.com.br/bens/1/img-2.jpg")])).toEqual([u("https://x.com.br/bens/1/img-2.jpg")]);
  });
});
