import * as cheerio from "cheerio";
import type { Extraido } from "@/lib/importar/extrair";
import { dataHora, dinheiro } from "@/lib/importar/extrair";
import { normalizar } from "@/lib/raiox/texto";

/** Texto visível em linhas limpas. */
export function linhas($: cheerio.CheerioAPI, sel?: string): string[] {
  const raiz = sel ? $(sel).first().clone() : $("body").clone();
  raiz.find("script, style, noscript, svg, iframe").remove();
  raiz.find("br").replaceWith("\n");
  raiz.find("p, div, li, tr, h1, h2, h3, h4, h5, td, th, span, strong, b, a").each((_, el) => {
    $(el).prepend("\n").append("\n");
  });
  return raiz
    .text()
    .split("\n")
    .map((l) => l.replace(/\s+/g, " ").trim())
    .filter(Boolean);
}

/** Linha seguinte ao rótulo ("Processo" → "1009303-71.2023.8.26.0048"). */
export function aposRotulo(ls: string[], rotulo: RegExp): string | undefined {
  const i = ls.findIndex((l) => rotulo.test(l));
  return i >= 0 ? ls[i + 1] : undefined;
}

/** Linhas entre dois marcadores (o primeiro incluso só se `incluir`). */
export function trechoEntre(ls: string[], inicio: RegExp, fim: RegExp): string[] {
  const i = ls.findIndex((l) => inicio.test(l));
  if (i < 0) return [];
  const resto = ls.slice(i + 1);
  const j = resto.findIndex((l) => fim.test(l));
  return j >= 0 ? resto.slice(0, j) : resto;
}

export function absoluta(href: string | undefined, base: string): string | undefined {
  if (!href || href.startsWith("javascript:")) return undefined;
  try {
    return new URL(href, base).toString();
  } catch {
    return undefined;
  }
}

/** "Araçatuba, SP" / "São Paulo / SP - Vila Lageado" / "ITAPIRA/SP" → cidade e UF. */
const UFS = new Set(
  "AC AL AP AM BA CE DF ES GO MA MT MS MG PA PB PR PE PI RJ RN RS RO RR SC SP SE TO".split(" "),
);

/** "Campinas/SP" → { cidade, uf }. Sigla que não é estado ("NI", "SI": não informado) vira vazio. */
export function cidadeUf(s: string | undefined): { cidade?: string; uf?: string } {
  const m = /([A-Za-zÀ-ú' .-]{2,60}?)\s*[,/–-]\s*([A-Z]{2})\b/.exec(s ?? "");
  if (!m || !UFS.has(m[2])) return {};
  const cidade = m[1]
    .replace(/^[\s.-]+/, "")
    .trim()
    .toLowerCase()
    .replace(/(^|\s)\S/g, (c) => c.toUpperCase())
    .replace(/\b(D[aeo]s?|E)\b/g, (c) => c.toLowerCase());
  return { cidade, uf: m[2] };
}

const NAO_CARRO =
  /\b(moto|motos|motocicleta|motoneta|ciclomotor|caminhao|caminhoes|cavalo mecanico|trator|empilhadeira|retroescavadeira|reboque|semi-?reboque|semirreboque|carreta|onibus|micro-?onibus|aeronave|aviao|helicoptero|barco|lancha|embarcacao|jet ?ski|maquina|escavadeira|colheitadeira|bicicleta|quadriciclo)\b/;

/**
 * Modelos de moto que costumam aparecer sem a palavra "moto" (Honda CG/Biz, Yamaha Fazer...).
 * "160 cilindradas" é moto; "1.496 cilindradas" é carro (a Sodré escreve assim nos judiciais).
 */
const MODELO_MOTO =
  /\b(honda|yamaha|suzuki|kawasaki|dafra|shineray|haojue|harley|triumph|ducati|ktm)\b[\s/-]*(c ?100|biz|cg|titan|fan|pop|start|xre|cb ?\d*|cbr|nxr|bros|pcx|lead|elite|nc ?\d+|fazer|factor|ybr|xtz|lander|crosser|neo|crypton|nmax|xmax|mt ?\d+|r\d+|yes|intruder|burgman|gsx|ninja|z\d+|versys|next|citycom|jet|worker|iron|sportster)\b|(?<![\d.,])\d{2,3} cilindradas\b/;

/** É carro de passeio / utilitário leve? (exclui motos, caminhões, máquinas, barcos). */
/** Reboque ("REB/Facchini") e caminhão VW pelo número ("VW/16.170", "Volkswagen 24.280"). */
const REBOQUE_OU_CAMINHAO = /(^|\W)reb\s*\/|\b(vw|volkswagen)\s*\/?\s*\d{1,2}\.\d{3}\b/;

export function ehCarro(texto: string): boolean {
  const t = normalizar(texto);
  return !NAO_CARRO.test(t) && !MODELO_MOTO.test(t) && !REBOQUE_OU_CAMINHAO.test(t);
}

/** Lê "1ª Praça: 30/11/2026 às 10:00" + "R$ 40.000,00" em datas/valores das praças. */
export function aplicarPraca(campos: Extraido, rotulo: string, data?: string, valor?: string) {
  const r = normalizar(rotulo);
  const d = dataHora(data);
  const v = dinheiro(valor);
  if (/\b1\s*[aªºo°]?\b|primeir|1a|1o/.test(r) && !/unica/.test(r)) {
    campos.data1aPraca = d ?? campos.data1aPraca;
    campos.lanceMinimo1a = v ?? campos.lanceMinimo1a;
  } else {
    // 2ª praça ou praça única: é a que fecha o leilão.
    campos.data2aPraca = d ?? campos.data2aPraca;
    campos.lanceMinimo2a = v ?? campos.lanceMinimo2a;
  }
}

/** Junta campos: os da direita só entram onde os da esquerda estão vazios. */
export function completar(base: Extraido, ...outros: (Extraido | undefined)[]): Extraido {
  const r: Extraido = { ...base };
  for (const o of outros) {
    if (!o) continue;
    for (const [k, v] of Object.entries(o) as [keyof Extraido, never][]) {
      if (v !== undefined && v !== null && (r[k] === undefined || r[k] === null)) r[k] = v;
    }
  }
  return r;
}

/** Remove campos indefinidos (para usar como "por cima" de outro objeto). */
export function definidos<T extends object>(o: T): Partial<T> {
  return Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined && v !== null && v !== "")) as Partial<T>;
}
