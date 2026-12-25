import { normalizar } from "./texto";

/**
 * Quem paga os débitos do carro (IPVA, licenciamento, multas) e quanto eles somam.
 *
 * Ordem de decisão:
 * 1. O que você marcou no lote.
 * 2. O que o edital (ou a descrição do lote) diz.
 * 3. Edital calado: regra legal. Na arrematação judicial os débitos do bem se sub-rogam
 *    no preço (art. 908, §1º, do CPC; art. 130, par. único, do CTN por analogia): saem do
 *    valor pago, não do bolso de quem arremata.
 *    Fora do processo judicial essa regra não existe: se o texto não diz, conte com pagar.
 */
export type InfoDebitos = {
  /** true = você paga além do lance. */
  ficam: boolean;
  fonte: "voce" | "edital" | "lei" | "sem-info" | "canal";
  /** Frase do edital/lote que decidiu (texto original). */
  trecho?: string;
  /** Soma dos débitos citados no edital/lote (valor aproximado, da data da consulta). */
  valor: number | null;
  /** Frases de onde saíram os valores. */
  valorTrechos: string[];
  /** Se o texto do edital já foi lido (sem ele a decisão vem só da descrição ou da lei). */
  editalLido: boolean;
};

const ALVO = /(sub-?roga|debitos?|ipva|multas?|licenciamento|tributos?|tributari|fiscais|creditos que recaem|onus)/;

/** Frase diz que os débitos ficam com quem arremata. */
const FICAM = [
  /(debitos?|ipva|multas?|licenciamento|tributos?|onus)[^.;]{0,140}(por conta|a cargo|de responsabilidade|sob responsabilidade|serao suportad\w+ pelo|pagos? pelo|correrao por conta)[^.;]{0,30}(do |pelo |exclusiva do )?(arrematante|adquirente|comprador)/,
  /(arrematante|adquirente|comprador)[^.;]{0,60}(arcara|e responsavel|sera responsavel|respondera|devera (pagar|quitar|arcar))[^.;]{0,100}(debitos?|ipva|multas?|licenciamento|tributos?)/,
  /responsabilidade d[oa] (arrematante|adquirente|comprador)\w*[^.;]{0,20}o pagamento[^.;]{0,60}(debitos?|ipva|multas?)/,
];

/** Frase diz que os débitos saem do preço / não ficam com quem arremata. */
const NAO_FICAM = [
  /sub-?roga/,
  /livres? e desembaracad/,
  /(debitos?|ipva|multas?|tributos?)[^.;]{0,100}(nao serao|nao sera|nao ficam|nao ficarao|nao cabe|nao caberao)[^.;]{0,50}(arrematante|adquirente)/,
  /(debitos?|ipva|multas?|tributos?)[^.;]{0,100}(serao|sera) (quitad|pag|deduzid|satisfeit|abatid)\w*[^.;]{0,60}(produto|preco|valor) da (arrematacao|alienacao|venda)/,
  /nao devendo o arrematante arcar/,
  /responsabilidade d[oa] (empresa )?(vendedor|comitente)\w*[^.;]{0,30}o pagamento[^.;]{0,60}(debitos?|ipva|multas?)/,
];

/** Valores que não são débito do carro (dívida do processo, IPTU, condomínio...). */
const NAO_E_DO_CARRO = /processo|exequend|desta acao|da acao|execucao|condomin|iptu|incra|fiduciari|honorari|custas|comissao|atualizado ate/;

function frases(texto: string): string[] {
  return texto
    .split(/(?<=[.;])\s+|\n{2,}|\n(?=\s*(?:\d+[).-]|[a-z]\)|[ivx]+[).-])\s)/i)
    .map((f) => f.replace(/\s+/g, " ").trim())
    .filter((f) => f.length > 5);
}

export function decidirDebitos(texto: string): { ficam: boolean; trecho: string } | null {
  let nao: string | null = null;
  for (const f of frases(texto)) {
    // Pontos de milhar ("R$ 1.000,00") não encerram a frase para as regras.
    const n = normalizar(f).replace(/(\d)\.(\d)/g, "$1$2");
    if (!ALVO.test(n)) continue;
    // "arcará com os custos de remoção..., excetuando-se os débitos ... sub-rogados": a exceção vale.
    const negado = NAO_FICAM.some((p) => p.test(n));
    if (negado) {
      // Prefere a frase que fala do preço/lance (a mais clara para quem lê).
      if (!nao || (/preco|lance|valor da arrematacao/.test(n) && !/preco|lance|valor da arrematacao/.test(normalizar(nao)))) nao = f;
      continue;
    }
    if (FICAM.some((p) => p.test(n))) return { ficam: true, trecho: f };
  }
  return nao ? { ficam: false, trecho: nao } : null;
}

const RS = /r\$\s?(\d{1,3}(?:\.\d{3})*(?:,\d{2})?|\d+(?:,\d{2})?)/g;
const DEB_VALOR = /(debitos?|ipva|multas?|licenciamento|dpvat|divida ativa|tributari|fiscais)/;

/** Soma os débitos do carro citados no texto (cada valor contado uma vez). */
export function valorDosDebitos(texto: string): { valor: number | null; trechos: string[] } {
  const vistos = new Set<number>();
  const trechos: string[] = [];
  let soma = 0;
  for (const f of frases(texto)) {
    const n = normalizar(f);
    if (!DEB_VALOR.test(n)) continue;
    let achou = false;
    let ultimoFim = 0;
    for (const m of n.matchAll(RS)) {
      const i = m.index!;
      // O rótulo do valor está logo antes dele (sem outro R$ no meio).
      const antes = n.slice(Math.max(ultimoFim, i - 140), i);
      ultimoFim = i + m[0].length;
      if (!DEB_VALOR.test(antes) || NAO_E_DO_CARRO.test(antes)) continue;
      const v = Number(m[1].replace(/\./g, "").replace(",", "."));
      if (!(v > 0) || v > 500_000 || vistos.has(v)) continue;
      vistos.add(v);
      soma += v;
      achou = true;
    }
    if (achou && trechos.length < 4) trechos.push(f.length > 260 ? f.slice(0, 257) + "…" : f);
  }
  return { valor: vistos.size ? Math.round(soma * 100) / 100 : null, trechos };
}

/** Descrições de frota vêm numa frase só: começa o trecho onde ele fala dos débitos. */
const recortar = (t: string) => {
  const i = t.search(/ser[áa] de responsabilidade/i);
  const r = i > 0 ? t.slice(i) : t;
  return r.length > 300 ? r.slice(0, 297) + "…" : r;
};

/** Fora do judicial: o anúncio diz que o carro vai sem débitos ou com o IPVA pago. */
const QUITADO = /\bs(?:em|\s?\/)\s*d[ée]bitos\b|ipva\s+\d{4}\s+pago/i;
/** Débitos de depois da compra são sempre de quem comprou: não dizem nada sobre os antigos. */
const DEPOIS_DA_VENDA = /ap[óo]s a (data da )?(venda|arremata)|transfer[êe]ncia\b[^.]*(ipva|licenciamento)|licenciamento \d{4}[^.]*ipva \d{4}/i;

export function analisarDebitos(l: {
  tipo?: string | null;
  descricao?: string | null;
  textoEdital?: string | null;
  ajustes?: { debitosFicam?: boolean; debitos?: number } | null;
}): InfoDebitos {
  const textos = [l.textoEdital, l.descricao].filter(Boolean).join("\n\n");
  const { valor, trechos } = valorDosDebitos(textos);
  const base = { valor: l.ajustes?.debitos ?? valor, valorTrechos: trechos, editalLido: !!l.textoEdital?.trim() };
  if (l.ajustes?.debitosFicam != null) return { ...base, ficam: l.ajustes.debitosFicam, fonte: "voce" };
  // Venda direta: o vendedor quita os débitos; o que sobra (multas pequenas) já entra como custo do canal.
  if (l.tipo === "direta") return { ...base, valor: l.ajustes?.debitos ?? null, valorTrechos: [], ficam: l.ajustes?.debitos != null, fonte: l.ajustes?.debitos != null ? "voce" : "canal" };
  const nadaConsta = /d[ée]bitos em aberto:\s*nada consta/i.test(textos);
  if (l.tipo === "extrajudicial") {
    // " - " separa assuntos nesses anúncios ("IPVA 2026 PAGO - Regularização do motor por conta do comprador").
    const d = decidirDebitos(frases(textos.replace(/\s-\s/g, ". ")).filter((f) => !DEPOIS_DA_VENDA.test(f)).join("\n\n"));
    if (d) return { ...base, ficam: d.ficam, fonte: "edital", trecho: recortar(d.trecho), ...(base.valor == null && nadaConsta ? { valor: 0 } : {}) };
    const quitado = QUITADO.exec(textos)?.[0];
    if (quitado) return { ...base, ficam: false, fonte: "edital", trecho: quitado };
    return { ...base, ficam: true, fonte: "sem-info" };
  }
  // O edital manda; a descrição do lote vem depois.
  const d = decidirDebitos(l.textoEdital ?? "") ?? decidirDebitos(l.descricao ?? "");
  if (d) return { ...base, ficam: d.ficam, fonte: "edital", trecho: recortar(d.trecho) };
  return { ...base, ficam: false, fonte: "lei" };
}
