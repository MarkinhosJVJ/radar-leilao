import * as cheerio from "cheerio";
import { dinheiro, extrairDoTexto } from "@/lib/importar/extrair";
import { GUARI, LOOP } from "@/lib/raiox/canais";
import { baixar } from "./http";
import type { Conector, LoteColetado } from "./tipos";
import { cidadeUf, completar, definidos } from "./util";

/** Venda direta (sem leilão): Guari Veículos e Loop Revenda. */

const UUID = "[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}";
const limpo = (s: string) => s.replace(/\s+/g, " ").trim();

/** Só o que interessa do texto; número de processo e praça não existem aqui. */
function camposDoTitulo(titulo: string, anos: RegExpExecArray | null) {
  const e = extrairDoTexto(`${titulo}\n${anos ? `${anos[1]}/${anos[2]}` : ""}`);
  return definidos({ marca: e.marca, modelo: e.modelo, combustivel: e.combustivel, anoFabricacao: anos ? Number(anos[1]) : undefined, anoModelo: anos ? Number(anos[2]) : undefined });
}

/** Siglas de fábrica da GM: "10TAT PR2" = 1.0 turbo automático Premier; "18L AT" = 1.8 automático; "10MT LT2" = 1.0 manual LT. */
export function abrirSiglasGm(modelo: string): string {
  return modelo
    .replace(/\b(1)([02468])(T|L)?\s?(AT|MT|A|M)\b/g, (_, a, b, turbo, cambio) => `${a}.${b}${turbo === "T" ? " Turbo" : ""} ${cambio[0] === "A" ? "Aut" : "Mec"}`)
    .replace(/\bPR\d?\b/g, "Premier")
    .replace(/\bLT\d\b/g, "LT");
}

/** "CHEVROLET/TRACKER 12T A PR": o que vem depois da barra é o modelo inteiro. */
function modeloDaGuari(titulo: string): string | undefined {
  const m = /^([^/]+)\/(.+)$/.exec(titulo);
  if (!m) return undefined;
  return (/^(chevrolet|gm)$/i.test(m[1].trim()) ? abrirSiglasGm(m[2]) : m[2]).trim().slice(0, 45);
}

/** "1 km" num carro usado é campo não preenchido. */
const kmValido = (s: string | undefined) => {
  const n = Number(s?.replace(/\./g, ""));
  return n >= 100 && n < 1_000_000 ? n : undefined;
};

/** Cards da Guari: os da vitrine (sem login) ou os de um evento aberto pela pessoa. */
export function lerCardsGuari(html: string): LoteColetado[] {
  const $ = cheerio.load(html);
  const itens = new Map<string, LoteColetado>();
  $(".lote-card").each((_, el) => {
    const c = $(el);
    const id = new RegExp(`anuncio(?:%2F|/)(${UUID})`, "i").exec($.html(el))?.[1];
    const titulo = limpo(c.find(".lote-title").first().text());
    if (!id || !titulo) return;
    c.find("script, style, svg").remove();
    const texto = limpo(c.find(".lote-card-body").text() || c.text());
    const anos = /\b((?:19|20)\d{2})\s*\/\s*((?:19|20)\d{2})/.exec(texto);
    const tempo = /^(\d{4}-\d{2}-\d{2}) (\d{2}:\d{2}:\d{2})$/.exec(c.find("[data-tempo]").attr("data-tempo") ?? "");
    const foto = c.find("img").first().attr("src");
    itens.set(id, {
      idExterno: `guari-${id}`,
      url: `${GUARI.site}/anuncio/${id}`,
      titulo: anos ? `${titulo} ${anos[1]}/${anos[2]}` : titulo,
      descricao: /financie/i.test(c.text()) ? "Aceita financiamento." : "",
      fotos: foto?.startsWith("https://") && !/placeholder/i.test(foto) ? [foto] : [],
      direta: {},
      campos: completar(
        definidos({
          ...cidadeUf(limpo(c.find("[data-lucide=map-pin]").first().parent().text())),
          modelo: modeloDaGuari(titulo),
          km: kmValido(/([\d.]+)\s*km\b/i.exec(texto)?.[1]),
          data2aPraca: tempo ? new Date(`${tempo[1]}T${tempo[2]}-03:00`) : undefined,
          lanceMinimo2a: dinheiro(c.find(".lote-price-val").first().text()),
        }),
        camposDoTitulo(titulo, anos),
      ),
    });
  });
  return [...itens.values()];
}

/** "28/12 às 10:00" não traz o ano: vale a próxima vez que essa data acontece. */
function encerraEm(dia: string, mes: string, hora: string, agora: Date): Date {
  const ano = agora.getFullYear();
  const d = new Date(`${ano}-${mes}-${dia}T${hora}:00-03:00`);
  return agora.getTime() - d.getTime() > 180 * 86_400_000 ? new Date(`${ano + 1}-${mes}-${dia}T${hora}:00-03:00`) : d;
}

/** Só os selos conhecidos, com texto nosso: "laudo cautelar reprovado", "IPVA pago". */
function lerSelos(s = ""): string {
  const laudo = /laudo cautelar (aprovado|reprovado)/i.exec(s)?.[1].toLowerCase();
  return [laudo && `Laudo cautelar ${laudo}.`, /ipva pago/i.test(s) && "IPVA pago."].filter(Boolean).join(" ");
}

export type CardLoop = { url: string; texto: string; foto?: string; selos?: string };

/** Texto do card da Loop: "Em Alta / VOLKSWAGEN T-CROSS / versão / 2022/2022 109.663 km / R$95.100 / Encerra em ... / São Paulo - SP". */
export function lerCardLoop(c: CardLoop, agora = new Date()): LoteColetado | null {
  let id: string | undefined;
  try {
    const u = new URL(c.url);
    if (u.protocol === "https:" && /^(www\.)?looprevenda\.com\.br$/.test(u.hostname)) id = /^\/veiculo\/(\d+)\/?$/.exec(u.pathname)?.[1];
  } catch {
    return null;
  }
  const ls = c.texto.split("\n").map(limpo).filter(Boolean);
  const texto = ls.join("\n");
  const iAno = ls.findIndex((l) => /^(19|20)\d{2}\/(19|20)\d{2}/.test(l));
  if (!id || iAno < 1) return null;
  const anos = /^((?:19|20)\d{2})\/((?:19|20)\d{2})/.exec(ls[iAno]);
  const titulo = ls
    .slice(0, iAno)
    .filter((l) => !/^(em alta|novo|novidade|oferta|oportunidade|compre j[áa]|em breve|\d+\s*(\/|de)\s*\d+)$/i.test(l))
    .slice(-2)
    .join(" ");
  if (!titulo) return null;
  const km = /^\s*([\d.]+)\s*km\b/i.exec(`${ls[iAno].slice(9)} ${ls[iAno + 1] ?? ""}`)?.[1];
  const fim = /Encerra em\s*(\d{2})\/(\d{2})\s*(?:às|as)\s*(\d{2}:\d{2})/i.exec(texto);
  const lugar = [...ls].reverse().find((l) => /^[A-Za-zÀ-ú' .]+ - [A-Z]{2}$/.test(l));
  let foto: string | undefined;
  try {
    foto = c.foto && new URL(c.foto).protocol === "https:" ? c.foto : undefined;
  } catch {}
  return {
    idExterno: `loop-${id}`,
    url: `${LOOP.site}/veiculo/${id}`,
    titulo: `${titulo} ${anos![1]}/${anos![2]}`,
    descricao: lerSelos(c.selos),
    fotos: foto ? [foto] : [],
    direta: { comprador: "cnpj" },
    campos: completar(
      definidos({
        ...cidadeUf(lugar),
        km: kmValido(km),
        data2aPraca: fim ? encerraEm(fim[1], fim[2], fim[3], agora) : undefined,
        lanceMinimo2a: dinheiro(/R\$\s*[\d.,]+/.exec(texto)?.[0]),
      }),
      camposDoTitulo(titulo, anos),
    ),
  };
}

/** A vitrine da página inicial é o que a Guari mostra sem login. Os eventos completos entram pelo favorito. */
export const guari: Conector & { _cache: Map<string, LoteColetado> } = {
  slug: GUARI.slug,
  nome: GUARI.nome,
  site: GUARI.site,
  _cache: new Map(),
  async listar() {
    const { html } = await baixar(`${GUARI.site}/`);
    const itens = lerCardsGuari(html);
    this._cache = new Map(itens.map((l) => [l.idExterno, l]));
    return itens.map((l) => ({ idExterno: l.idExterno, url: l.url, titulo: l.titulo, judicial: false, extrajudicial: true, cidade: l.campos.cidade, uf: l.campos.uf, campos: l.campos }));
  },
  async detalhar(r) {
    const l = this._cache.get(r.idExterno);
    return l ? [l] : [];
  },
};
