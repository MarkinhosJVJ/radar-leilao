import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { abrirSiglasGm, lerCardLoop, lerCardsGuari } from "./direta";
import { CONFIG_PADRAO, raioX } from "@/lib/raiox";
import { scriptDireta } from "@/components/FavoritoNavegador";
import { rankearModelos } from "../fipe-auto";
import { ehCarro } from "./util";

const html = readFileSync(path.join(__dirname, "__fixtures__", "guari-inicio.html"), "utf8");
const agora = new Date("2026-12-25T12:00:00-03:00");
const card = (linhas: string[]) => ({ url: "https://looprevenda.com.br/veiculo/60108162?atratividade=em_alta", texto: linhas.join("\n") });

describe("Guari Veículos", () => {
  const itens = lerCardsGuari(html);
  it("lê os cards da vitrine", () => {
    expect(itens).toHaveLength(3);
    const t = itens[0];
    expect(t).toMatchObject({
      idExterno: "guari-c23b26ab-2674-7b9a-a138-b3cc1c63ccf5",
      url: "https://www.guariveiculos.com.br/anuncio/c23b26ab-2674-7b9a-a138-b3cc1c63ccf5",
      titulo: "CHEVROLET/TRACKER 12T A PR 2025/2026",
      direta: {},
      campos: { marca: "Chevrolet", anoFabricacao: 2025, anoModelo: 2026, km: 9450, cidade: "Caçapava", uf: "SP", lanceMinimo2a: 108000 },
    });
    expect(t.campos.data2aPraca?.toISOString()).toBe("2026-12-29T19:13:30.000Z");
    expect(t.fotos[0]).toMatch(/\/midia\/t\//);
    expect(t.campos.processo).toBeUndefined();
  });
  it("traduz as siglas da GM para a FIPE entender", () => {
    expect(itens[0].campos.modelo).toBe("TRACKER 1.2 Turbo Aut Premier");
    expect(abrirSiglasGm("ONIX PLUS 10TAT PR2")).toBe("ONIX PLUS 1.0 Turbo Aut Premier");
    expect(abrirSiglasGm("ONIX PLUS 10MT LT2")).toBe("ONIX PLUS 1.0 Mec LT");
    expect(abrirSiglasGm("SPIN 18L AT LTZ")).toBe("SPIN 1.8 Aut LTZ");
    const fipe = ["TRACKER 1.2 Turbo 12V Flex Aut.", "TRACKER Premier 1.0 Turbo 12V Flex Aut.", "TRACKER Premier 1.2 Turbo 12V Flex Aut.", "TRACKER RS 1.2 Turbo 12V Flex Aut."];
    expect(rankearModelos(fipe.map((nome, i) => ({ codigo: String(i), nome })), itens[0].campos.modelo!, itens[0].titulo, "", 2026)[0].nome).toBe(fipe[2]);
  });
  it("lê marca de duas palavras", () => {
    const r = itens.find((i) => /RANGE/.test(i.titulo))!;
    expect(r.campos).toMatchObject({ marca: "Land Rover", lanceMinimo2a: 750000 });
  });
});

describe("Loop Revenda", () => {
  it("lê o card com ano e km colados", () => {
    const l = lerCardLoop(card(["Em Alta", "VOLKSWAGEN T-CROSS", "1.4 250 TSI TOTAL FLEX HIGHLINE AUTOMÁTICO", "2022/2022109.663 km", "R$95.100", "Encerra em 28/12 às 10:00", "São Paulo - SP"]), agora)!;
    expect(l).toMatchObject({
      idExterno: "loop-60108162",
      url: "https://looprevenda.com.br/veiculo/60108162",
      direta: { comprador: "cnpj" },
      campos: { marca: "Volkswagen", anoModelo: 2022, km: 109663, lanceMinimo2a: 95100, cidade: "São Paulo", uf: "SP" },
    });
    expect(l.campos.data2aPraca?.toISOString()).toBe("2026-12-28T13:00:00.000Z");
  });
  it("ano e km em linhas separadas, km não preenchido e virada do ano", () => {
    const l = lerCardLoop(card(["VOLKSWAGEN SAVEIRO", "1.6 MI CS 8V FLEX", "2012/2012", "1 km", "R$18.000", "Encerra em 03/01 às 10:00", "Jundiaí - SP"]), agora)!;
    expect(l.campos.km).toBeUndefined();
    expect(l.campos.data2aPraca?.toISOString()).toBe("2027-01-03T13:00:00.000Z");
  });
  it("guarda o laudo e avisa quando foi reprovado", () => {
    const l = lerCardLoop({ ...card(["MERCEDES-BENZ CLASSE A", "1.6 200 TURBO", "2013/2014134.639 km", "R$45.800", "São Paulo - SP"]), selos: "laudo cautelar reprovado. IPVA pago" }, agora)!;
    expect(l.descricao).toBe("Laudo cautelar reprovado. IPVA pago.");
    const r = raioX({ tipo: "direta", fonte: "loop-revenda", comprador: "cnpj", titulo: l.titulo, descricao: l.descricao, ...l.campos }, null, CONFIG_PADRAO, agora);
    expect(r.riscos.some((x) => x.id === "laudo-reprovado")).toBe(true);
  });
  it("recusa outro site, card vazio e moto", () => {
    expect(lerCardLoop({ url: "https://looprevenda.com.br.golpe.com/veiculo/1", texto: "X\n2020/2020" }, agora)).toBeNull();
    expect(lerCardLoop(card(["Ver mais"]), agora)).toBeNull();
    expect(ehCarro(lerCardLoop(card(["HONDA CG 160", "FAN", "2020/2020", "R$9.000"]), agora)!.titulo)).toBe(false);
  });
});

describe("contas da venda direta", () => {
  const base = { tipo: "direta", titulo: "CHEVROLET/ONIX PLUS 10MT LT2 2025/2025", anoModelo: 2025, uf: "SP", lanceMinimo2a: 58000, data2aPraca: new Date("2026-12-29T16:14:00-03:00"), fipeValor: 77031, fotos: [{ url: "https://x.com/a.jpg" }] };
  const ids = (r: ReturnType<typeof raioX>) => r.riscos.map((x) => x.id);

  it("Guari: sem comissão, multas antigas na conta e débitos com o vendedor", () => {
    const r = raioX({ ...base, fonte: "guari", comprador: "cpf" }, null, CONFIG_PADRAO, agora);
    expect(r.valores.custos.some((c) => /comiss|taxa sobre/i.test(c.nome))).toBe(false);
    // 58.000 + guincho 400 + multas 800 + reparos 2.500 + transferência 450
    expect(r.valores.custoTotal).toBe(62150);
    expect(r.valores.debitosFicam).toBe(false);
    expect(r.valores.limites).toMatchObject({ pctRevenda: 75, pctUso: 90 });
    expect(ids(r)).toContain("so-uso");
    expect(ids(r)).not.toContain("sem-processo");
    expect(ids(r)).not.toContain("comprador-a-confirmar");
  });
  it("Loop: soma as taxas dos termos e avisa que é só CNPJ", () => {
    const r = raioX({ ...base, fonte: "loop-revenda", comprador: "cnpj" }, null, CONFIG_PADRAO, agora);
    expect(r.valores.custoTotal).toBe(58000 + 2900 + 400 + 1900 + 2500 + 450);
    expect(ids(r)).toEqual(expect.arrayContaining(["so-cnpj", "taxas-a-confirmar"]));
    expect(r.veredito).not.toBe("recomendado");
  });
  it("sem dizer quem compra, pede para confirmar; débito informado por você entra na conta", () => {
    const r = raioX({ ...base, fonte: "guari", ajustes: { debitos: 1000 } }, null, CONFIG_PADRAO, agora);
    expect(ids(r)).toContain("comprador-a-confirmar");
    expect(r.valores.custoTotal).toBe(63150);
  });
});

describe("favorito da venda direta", () => {
  type No = { href?: string; src?: string; alt?: string; innerText?: string; outerHTML?: string; li?: No; querySelector?: unknown; querySelectorAll?: unknown; closest?: unknown };
  /** Roda o favorito com uma página falsa e devolve o que ele enviaria. */
  async function rodar(host: string, seletores: (s: string) => No[]) {
    const js = decodeURIComponent(scriptDireta("https://radar.exemplo", "chave-de-teste").slice("javascript:".length));
    const envios: { url: string; corpo: { chave: string; itens: Record<string, string>[] } }[] = [];
    const avisos: string[] = [];
    const fetchFalso = async (url: string, o: { body: string }) => (envios.push({ url, corpo: JSON.parse(o.body) }), { json: async () => ({ mensagem: "ok" }) });
    await new Function("location", "document", "fetch", "alert", `return ${js}`)({ hostname: host }, { querySelectorAll: seletores }, fetchFalso, (m: string) => avisos.push(m));
    return { envios, avisos };
  }

  it("na Guari manda os cards da tela", async () => {
    const { envios } = await rodar("www.guariveiculos.com.br", (s) => (s === ".lote-card" ? [{ outerHTML: "<div class=lote-card>x</div>" }] : []));
    expect(envios[0].url).toBe("https://radar.exemplo/api/receber/direta");
    expect(envios[0].corpo).toEqual({ chave: "chave-de-teste", itens: [{ html: "<div class=lote-card>x</div>" }] });
  });
  it("na Loop junta texto, foto e selos do mesmo carro", async () => {
    const href = "https://looprevenda.com.br/veiculo/60099360?atratividade=em_alta";
    const li: No = {};
    const no = (innerText: string, img?: string): No => ({ href, innerText, closest: () => li, querySelector: () => (img ? { src: img } : null) });
    const links = [no("", "https://x.com/vehicle-photos/a.jpg"), no("MERCEDES-BENZ CLASSE A\n1.6\n2013/2014134.639 km\nR$45.800\nSão Paulo - SP")];
    li.querySelectorAll = (s: string) => (s.startsWith("a[") ? links : [{ alt: "laudo cautelar reprovado" }, { alt: "Frente" }]);
    const { envios } = await rodar("looprevenda.com.br", () => links);
    expect(envios[0].corpo.itens).toHaveLength(1);
    const [i] = envios[0].corpo.itens;
    expect(i).toMatchObject({ url: href.split("?")[0], foto: "https://x.com/vehicle-photos/a.jpg", selos: "laudo cautelar reprovado" });
    expect(lerCardLoop({ url: i.url, texto: i.texto, foto: i.foto, selos: i.selos }, agora)?.campos.lanceMinimo2a).toBe(45800);
  });
  it("em outro site só avisa", async () => {
    const { envios, avisos } = await rodar("guariveiculos.com.br.golpe.com", () => []);
    expect(envios).toHaveLength(0);
    expect(avisos[0]).toMatch(/Abra a Guari/);
  });
});
