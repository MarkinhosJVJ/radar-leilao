import { extrairNumeroCNJ } from "@/lib/fontes/esaj";
import { normalizar } from "@/lib/raiox/texto";

/** Campos que dá para tirar do texto de um lote / edital. */
export type Extraido = {
  titulo?: string;
  marca?: string;
  modelo?: string;
  anoFabricacao?: number;
  anoModelo?: number;
  placa?: string;
  chassi?: string;
  renavam?: string;
  cor?: string;
  combustivel?: string;
  km?: number;
  cidade?: string;
  uf?: string;
  processo?: string;
  vara?: string;
  avaliacao?: number;
  data1aPraca?: Date;
  lanceMinimo1a?: number;
  data2aPraca?: Date;
  lanceMinimo2a?: number;
  lanceAtual?: number;
  comissaoPct?: number;
};

export const MARCAS = [
  "Chevrolet", "Volkswagen", "Fiat", "Ford", "Toyota", "Honda", "Hyundai", "Renault", "Nissan", "Jeep",
  "Peugeot", "Citroën", "Mitsubishi", "Kia", "BMW", "Mercedes-Benz", "Audi", "Volvo", "Land Rover",
  "Chery", "Caoa Chery", "BYD", "GWM", "JAC", "Suzuki", "Subaru", "Dodge", "RAM", "Porsche", "Mini",
  "Troller", "Lexus", "Yamaha",
];
const APELIDOS: Record<string, string> = { "range rover": "Land Rover", gm: "Chevrolet", vw: "Volkswagen", "mercedes benz": "Mercedes-Benz", mercedes: "Mercedes-Benz", citroen: "Citroën" };

/** "R$ 36.000,00" → 36000 */
export function dinheiro(s: string | undefined | null): number | undefined {
  if (!s) return undefined;
  const m = /(\d{1,3}(?:\.\d{3})+|\d+)(?:,(\d{1,2}))?/.exec(s);
  if (!m) return undefined;
  const v = Number(m[1].replace(/\./g, "") + "." + (m[2] ?? "0"));
  return Number.isFinite(v) ? v : undefined;
}

/** "10/01/2027 às 14:00" → Date no horário de Brasília. */
export function dataHora(s: string | undefined | null): Date | undefined {
  const m = /(\d{2})\/(\d{2})\/(\d{2,4})(?:[^\d]{1,8}(\d{1,2})[:h](\d{2})?)?/.exec(s ?? "");
  if (!m) return undefined;
  const ano = m[3].length === 2 ? `20${m[3]}` : m[3];
  const hh = (m[4] ?? "12").padStart(2, "0");
  const mm = m[5] ?? "00";
  const d = new Date(`${ano}-${m[2]}-${m[1]}T${hh}:${mm}:00-03:00`);
  return Number.isNaN(d.getTime()) ? undefined : d;
}

const RS = String.raw`r\$\s*([\d.]+(?:,\d{1,2})?)`;
const DATA = String.raw`(\d{2}\/\d{2}\/\d{2,4}(?:[^\d\n]{1,8}\d{1,2}[:h]\d{0,2})?)`;

/**
 * Procura o bloco de uma praça (1ª ou 2ª) e tira data e lance mínimo.
 * Aceita "1ª praça", "1º leilão", "primeira praça", "1ª hasta", "1º pregão".
 */
function praca(t: string, n: 1 | 2): { data?: Date; lance?: number } {
  const nome = n === 1 ? String.raw`(?:1\s*[ªºoa°]|primeir[oa])` : String.raw`(?:2\s*[ªºoa°]|segund[oa])`;
  const re = new RegExp(String.raw`${nome}\s*(?:praca|leilao|hasta|pregao)`, "g");
  const out: { data?: Date; lance?: number } = {};
  for (const m of t.matchAll(re)) {
    // Olha até o início da próxima praça ou 220 caracteres.
    const resto = t.slice(m.index! + m[0].length, m.index! + m[0].length + 220);
    const corte = resto.search(/(?:1\s*[ªºoa°]|2\s*[ªºoa°]|primeir[oa]|segund[oa])\s*(?:praca|leilao|hasta|pregao)/);
    const bloco = corte > 0 ? resto.slice(0, corte) : resto;
    // "iniciará no dia X e encerrará no dia Y": vale a data de encerramento.
    const encerra = new RegExp(String.raw`(?:encerr|termin|fim)\w*[^\d]{0,40}${DATA}`).exec(bloco)?.[1];
    out.data ??= dataHora(encerra ?? new RegExp(DATA).exec(bloco)?.[1]);
    const lance = new RegExp(RS).exec(bloco)?.[1];
    if (lance) out.lance ??= dinheiro(lance);
    // "por 60% da avaliação" (sem valor explícito)
    if (!out.lance) {
      const pct = /(\d{2,3})\s*%\s*(?:do valor )?d[ao] (?:valor de )?avaliac/.exec(bloco)?.[1];
      if (pct) out.lance = -Number(pct); // marcado como percentual; resolvido depois
    }
  }
  return out;
}

export function extrairDoTexto(textoOriginal: string): Extraido {
  const linhas = textoOriginal.split(/\n/).map((l) => l.trim()).filter(Boolean);
  const t = normalizar(textoOriginal);
  const e: Extraido = {};

  e.titulo = linhas.find((l) => l.length > 4)?.slice(0, 140);
  e.processo = extrairNumeroCNJ(textoOriginal) ?? undefined;

  const vara = /(\d{1,2}\s*[ªa]\s*vara [^\n,;.-]{3,60})/i.exec(textoOriginal)?.[1];
  if (vara) e.vara = vara.trim();

  // Marca e modelo: a primeira marca que aparece no texto (o título vem primeiro).
  const original = textoOriginal.normalize("NFC");
  let achado: { indice: number; fim: number; marca: string } | undefined;
  const candidatos: [string, string][] = [
    ...MARCAS.map((m) => [m, m] as [string, string]),
    ...Object.entries(APELIDOS),
    ["citroen", "Citroën"],
    ["mercedes-benz", "Mercedes-Benz"],
  ];
  for (const [token, marca] of candidatos) {
    const esc = token.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/ /g, "[\\s-]+");
    const m = new RegExp(`(?<![\\wÀ-ú])${esc}(?![\\wÀ-ú])`, "i").exec(original);
    if (m && (!achado || m.index < achado.indice || (m.index === achado.indice && m[0].length > achado.fim - achado.indice))) {
      achado = { indice: m.index, fim: m.index + m[0].length, marca };
    }
  }
  if (achado) {
    e.marca = achado.marca;
    // "Range Rover Evoque": o apelido faz parte do nome do modelo.
    const inicioModelo = /^range/i.test(original.slice(achado.indice)) ? achado.indice : achado.fim;
    const depois = original.slice(inicioModelo).replace(/^[\s/:,-]+/, "").replace(/^(chevrolet|volkswagen)[\s/:-]+/i, "");
    const modelo = /^([A-Za-zÀ-ú0-9][\wÀ-ú.-]*(?:[ \t]+[A-Za-zÀ-ú0-9][\wÀ-ú.-]*){0,3})/.exec(depois)?.[1];
    if (modelo) {
      e.modelo = modelo
        .replace(/[,;.]$/, "")
        .split(/[ \t]+(?:ano|placa|placas|cor|chassi|renavam|modelo|(?:19|20)\d{2}\b)/i)[0]
        .replace(/^modelo[ \t]+/i, "")
        .trim();
      if (/^(modelo|ano|cor|placa)$/i.test(e.modelo)) delete e.modelo;
    }
  }

  // Ano
  const anos =
    /(?:ano|fab(?:ricacao)?)[^\d]{0,25}(\d{4})\s*\/\s*(\d{4})/.exec(t) ?? /\b((?:19|20)\d{2})\s*\/\s*((?:19|20)\d{2})\b/.exec(t);
  if (anos) {
    e.anoFabricacao = Number(anos[1]);
    e.anoModelo = Number(anos[2]);
  } else {
    const ano =
      /\bano(?: modelo)?[:\s]+((?:19|20)\d{2})\b/.exec(t)?.[1] ??
      // Ano solto no título: "Range Rover Evoque - 2022", "Fiat/Tempra IE, 1995".
      /(?:^|[\s,-])((?:19[6-9]|20[0-3])\d)(?=[\s,.]|$)/.exec(normalizar(e.titulo ?? ""))?.[1];
    if (ano) e.anoModelo = Number(ano);
  }

  const placa = /placas?[:\s]*(?:n[ºo.]?\s*)?([a-z]{3}\s*-?\s*\d[a-z0-9]\d{2})\b/.exec(t)?.[1];
  if (placa) e.placa = placa.replace(/[\s-]/g, "").toUpperCase();
  const chassi = /chassi[:\s]*(?:n[ºo.]?\s*)?([a-hj-npr-z0-9]{17})\b/.exec(t)?.[1];
  if (chassi) e.chassi = chassi.toUpperCase();
  const renavam = /renavam[:\s]*(?:n[ºo.]?\s*)?(\d{9,11})/.exec(t)?.[1];
  if (renavam) e.renavam = renavam;
  const cor = /\bcor[:\s]+(branc[ao]|pret[ao]|prata|cinza|vermelh[ao]|azul|verde|amarel[ao]|bege|marrom|dourad[ao]|vinho|laranja|grafite)/.exec(t)?.[1];
  if (cor) e.cor = cor;
  const comb = /\b(flex|gasolina|alcool|etanol|diesel|eletrico|hibrido|gnv)\b/.exec(t)?.[1];
  if (comb) e.combustivel = comb;
  if (/(alcool|etanol)\s*\/\s*gasolina|gasolina\s*\/\s*(alcool|etanol)|bicombust/.test(t)) e.combustivel = "flex";
  const km = /([\d.]{2,9})\s*km\b/.exec(t)?.[1] ?? /quilometragem[:\s]*([\d.]+)/.exec(t)?.[1];
  if (km) e.km = Number(km.replace(/\./g, ""));

  // Local: "Local: São Paulo/SP", "Cidade: Campinas - SP", "SÃO MANUEL/SP"
  const local =
    /(?:local(?:izacao)?(?: do (?:bem|veiculo))?|cidade|comarca de|patio)[:\s]+(?:[^\n]{0,60}?[-,]\s*)?([a-zà-ú' ]{3,40}?)\s*[/-]\s*([a-z]{2})\b/i.exec(
      textoOriginal,
    ) ?? /\b([A-ZÀ-Ú][A-ZÀ-Úa-zà-ú' ]{2,40})\s*\/\s*(SP|RJ|MG|PR|SC|RS|GO|MS|MT|BA|PE|CE|ES|DF)\b/.exec(textoOriginal);
  // "consta no site do Detran/SP" não é cidade.
  if (local && !/detran|ciretran|\bsite\b|consta|informad/i.test(local[1])) {
    e.cidade = local[1].trim().replace(/\s+/g, " ").toLowerCase().replace(/(^|\s)\S/g, (c) => c.toUpperCase());
    e.uf = local[2].toUpperCase();
  }

  // Valores
  const aval = new RegExp(String.raw`(?:avaliad[oa] (?:em|por)|avaliacao|valor de avaliacao|valor da avaliacao)[^\d]{0,30}${RS}`).exec(t)?.[1];
  e.avaliacao = dinheiro(aval);
  const atual = new RegExp(String.raw`(?:lance atual|maior lance|ultimo lance)[^\d]{0,20}${RS}`).exec(t)?.[1];
  e.lanceAtual = dinheiro(atual);
  const com = /comissao[^%\d]{0,60}(\d{1,2}(?:,\d)?)\s*%/.exec(t)?.[1];
  if (com) e.comissaoPct = Number(com.replace(",", "."));

  const p1 = praca(t, 1);
  const p2 = praca(t, 2);
  e.data1aPraca = p1.data;
  e.data2aPraca = p2.data;
  const resolve = (v?: number) => (v != null && v < 0 ? (e.avaliacao ? (e.avaliacao * -v) / 100 : undefined) : v);
  e.lanceMinimo1a = resolve(p1.lance);
  e.lanceMinimo2a = resolve(p2.lance);

  // Remove campos vazios
  return Object.fromEntries(Object.entries(e).filter(([, v]) => v !== undefined && v !== "")) as Extraido;
}
