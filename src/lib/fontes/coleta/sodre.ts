import * as cheerio from "cheerio";
import { extrairNumeroCNJ } from "@/lib/fontes/esaj";
import { dataHora, dinheiro, extrairDoTexto, type Extraido } from "@/lib/importar/extrair";
import { baixar } from "./http";
import { comNavegador } from "./navegador";
import { taxasSodre } from "./sodre-extra";
import type { Conector, LoteColetado, Resumo } from "./tipos";
import { aposRotulo, cidadeUf, completar, definidos, linhas, trechoEntre } from "./util";

const SITE = "https://www.sodresantoro.com.br";
/** Lista pública dos judiciais, já filtrada em carros. Só aparece completa num navegador de verdade. */
const LISTA = `${SITE}/judiciais/lotes?lot_category=carros`;

/** Um cartão da listagem, como o navegador mostra: link, texto e foto. */
export type CartaoSodre = { href: string; texto: string; foto?: string };

/**
 * Texto do cartão, linha a linha:
 * "Leilão 29397 - 0001" / "2068" (visitas) / "VOLKSWAGEN NOVA SAVEIRO RB MBVS 19/19" / "(TJ) - 2ª VARA ..." /
 * "21/01/27 11:00" / "32 dias" / "Lance atual (R$) - n*3" / "34.600,00" / "OUTROS LOCAIS" / "-" (ou km)
 */
export function lerCartoesSodre(cartoes: CartaoSodre[]): Resumo[] {
  const itens: Resumo[] = [];
  const vistos = new Set<string>();
  for (const c of cartoes) {
    const id = /\/lote\/(\d+)/.exec(c.href)?.[1];
    if (!id || vistos.has(id)) continue;
    vistos.add(id);
    const ls = c.texto.split("\n").map((l) => l.replace(/\s+/g, " ").trim()).filter(Boolean);
    const iLeilao = ls.findIndex((l) => /^Leil[ãa]o \d+/i.test(l));
    // Depois do "Leilão N - L" vem o número de visitas; depois, o título.
    let iTitulo = iLeilao + 1;
    if (/^\d+$/.test(ls[iTitulo] ?? "")) iTitulo++;
    const titulo = ls[iTitulo] ?? "";
    const vara = ls.find((l) => /^\((TJ|TRT|TRF|JF)\)|\bvara\b|\bforo\b|\bju[ií]zo\b/i.test(l));
    const iLance = ls.findIndex((l) => /^Lance (inicial|atual)/i.test(l));
    const valor = iLance >= 0 ? dinheiro(ls.slice(iLance + 1).find((l) => /\d,\d{2}$/.test(l))) : undefined;
    const local = ls.slice(Math.max(iLance, 0)).find((l) => /\/\s*[A-Z]{2}$/.test(l));
    const campos: Extraido = definidos({
      vara: vara?.replace(/^\((TJ|TRT|TRF|JF)\)\s*-\s*/i, "").trim(),
      // A listagem não diz de qual praça é o "lance inicial"; a página do lote diz.
      lanceAtual: iLance >= 0 && /atual/i.test(ls[iLance]) ? valor : undefined,
    });
    itens.push({
      idExterno: `sodre-${id}`,
      url: c.href,
      titulo,
      judicial: !!vara || /\(TJ\)/.test(c.texto),
      // "GUARULHOS I / SP" é o pátio 1 de Guarulhos.
      ...cidadeUf(local?.replace(/\s+[IVX]+(?=\s*\/)/, "")),
      foto: c.foto,
      campos,
    });
  }
  return itens;
}

/** Página do lote (leilao.sodresantoro.com.br): praça, processo, vara, descrição, fotos e edital. */
export function lerDetalheSodre(html: string, r: Resumo): LoteColetado {
  const $ = cheerio.load(html);
  const ls = linhas($);
  const texto = ls.join("\n");

  const descricao = trechoEntre(ls, /^Descri[çc][ãa]o Detalhada$/i, /^Dados sujeitos a altera/i).join("\n");
  const processo = aposRotulo(ls, /^Processo:?$/i) ?? extrairNumeroCNJ(texto) ?? undefined;
  const vara = /^Vara:\s*(.+)$/im.exec(texto)?.[1]?.trim();
  const localGuarda = /^Local do lote:\s*(.+)$/im.exec(texto)?.[1]?.trim();

  // "2ª Praça" + "Data: 21/01/2027 - 11:00h" + "Lance Inicial:" "R$ 78.128" (ou "Lance atual:" "n*3" "R$ 34.600").
  const rotuloPraca = ls.find((l) => /^(\d)\s*[ªaº]\s*Pra[çc]a$|^Pra[çc]a [úu]nica$/i.test(l));
  const dm = /Data:\s*(\d{2}\/\d{2}\/\d{4})\s*-\s*(\d{1,2}:\d{2})/i.exec(texto);
  const data = dm ? dataHora(`${dm[1]} ${dm[2]}`) : undefined;
  const iLance = ls.findIndex((l) => /^Lance (inicial|atual):?$/i.test(l));
  const valorLance = iLance >= 0 ? dinheiro(ls.slice(iLance + 1, iLance + 4).find((l) => /^R\$/.test(l))) : undefined;
  const lanceInicial = iLance >= 0 && /inicial/i.test(ls[iLance]) ? valorLance : undefined;
  const lanceAtual = iLance >= 0 && /atual/i.test(ls[iLance]) ? valorLance : undefined;

  const praca: Extraido = {};
  if (rotuloPraca) {
    if (/^1/.test(rotuloPraca)) {
      praca.data1aPraca = data;
      praca.lanceMinimo1a = lanceInicial;
    } else {
      praca.data2aPraca = data;
      praca.lanceMinimo2a = lanceInicial;
    }
  }

  // "Comissão: 8.00% do valor do lance" + "Outros Débitos: 450,00" (vistoria e remoção, pagas ao leiloeiro).
  const comissao = /Comiss[^:]{1,6}o:\s*(\d+(?:[.,]\d+)?)\s*%/i.exec(texto)?.[1];
  const km = Number((aposRotulo(ls, /^KM:?$/i) ?? "").replace(/\D/g, "")) || undefined;
  const cor = aposRotulo(ls, /^Cor:?$/i);
  const combustivel = aposRotulo(ls, /^Combust[íi]vel:?$/i);

  // Fotos do próprio lote (photos.sodresantoro.com.br/veiculos/<leilão>/<lote>/...), sem repetir tamanhos.
  const loteId = /\/lote\/(\d+)/.exec(r.url)?.[1] ?? "";
  const fotos = [
    ...new Map(
      $("img")
        .map((_, img) => $(img).attr("src") || $(img).attr("data-src") || "")
        .get()
        .filter((u) => /photos\.sodresantoro\.com\.br\//i.test(u) && (!loteId || u.includes(`/${loteId}/`)))
        .map((u) => [u.split("?")[0], `${u.split("?")[0]}?ims=x597`] as const),
    ).values(),
  ];
  const editalUrl = $("a")
    .filter((_, a) => /^\s*Edital\s*$/i.test($(a).text()) && /\.pdf/i.test($(a).attr("href") ?? ""))
    .first()
    .attr("href");

  // O título termina com os anos abreviados ("... P22 14/15"): tira para não virarem parte do modelo.
  const anos = anosDoTitulo(r.titulo);
  const doTexto = completar(extrairDoTexto(`${anos.semAnos}\n${descricao}`), anos.campos);
  const local = r.cidade ? { cidade: r.cidade, uf: r.uf } : cidadeUf(localGuarda);
  const campos = completar(
    {
      ...doTexto,
      ...definidos({
        processo,
        vara: vara ?? r.campos?.vara,
        ...local,
        km,
        comissaoPct: comissao ? Number(comissao.replace(",", ".")) : undefined,
        cor: doTexto.cor ?? cor,
        combustivel: doTexto.combustivel ?? combustivel,
        lanceAtual: lanceAtual ?? r.campos?.lanceAtual,
      }),
    },
    praca,
    // Na 1ª praça do TJSP o lance inicial é a própria avaliação.
    praca.lanceMinimo1a ? { avaliacao: praca.lanceMinimo1a } : undefined,
  );
  return {
    idExterno: r.idExterno,
    url: r.url,
    titulo: r.titulo,
    descricao,
    fotos: fotos.length ? fotos : r.foto ? [r.foto] : [],
    editalUrl,
    localGuarda,
    taxas: taxasSodre(texto),
    campos,
  };
}

/** "HONDA CIVIC LXS 07/07" → anos 2007/2007 e o título sem eles. */
export function anosDoTitulo(titulo: string): { semAnos: string; campos: Extraido } {
  const m = /\s+(\d{2})\/(\d{2})$/.exec(titulo.trim());
  if (!m) return { semAnos: titulo, campos: {} };
  const limite = (new Date().getFullYear() % 100) + 1;
  const ano = (yy: string) => (Number(yy) <= limite ? 2000 : 1900) + Number(yy);
  return { semAnos: titulo.trim().slice(0, m.index), campos: { anoFabricacao: ano(m[1]), anoModelo: ano(m[2]) } };
}

export const sodre: Conector = {
  slug: "sodre",
  nome: "Sodré Santoro",
  site: SITE,
  async listar() {
    const cartoes = await comNavegador("sodresantoro.com.br", async (abrir) => {
      const page = await abrir(LISTA);
      // Os cartões chegam alguns segundos depois do carregamento.
      const achou = await page.waitForSelector("a[href*='/lote/']", { timeout: 30_000 }).catch(() => null);
      if (!achou) return [];
      await page.waitForTimeout(1500);
      return page.$$eval("a[href*='/lote/']", (as) =>
        as.map((a) => ({
          href: (a as HTMLAnchorElement).href,
          texto: (a as HTMLElement).innerText,
          foto: a.querySelector("img")?.getAttribute("src") || undefined,
        })),
      );
    });
    return lerCartoesSodre(cartoes);
  },
  async detalhar(r) {
    // A página do lote vem pronta do servidor: não precisa de navegador.
    const { html } = await baixar(r.url);
    return [lerDetalheSodre(html, r)];
  },
};
