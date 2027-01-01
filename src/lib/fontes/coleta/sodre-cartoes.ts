import { dataHora, dinheiro, extrairDoTexto } from "@/lib/importar/extrair";
import { nomeDoComitente, origemDoComitente, type Origem } from "./comitente";
import { baixar } from "./http";
import { anosDoTitulo, lerCartoesSodre, lerDetalheSodre, sodre, type CartaoSodre } from "./sodre";
import { localNoTexto, sodreExtra } from "./sodre-extra";
import type { Conector, LoteColetado, Resumo } from "./tipos";
import { completar, definidos } from "./util";

/**
 * Sodré pelo navegador da pessoa: o favorito lê os cartões que a lista mostra na tela e manda ao radar.
 * O radar separa judiciais (coletor "sodre") de banco e frota ("sodre-extra") e abre a página de cada
 * lote como sempre. Se a página recusar, o lote fica só com o que o cartão mostra.
 */

const LOTE = /^https:\/\/leilao\.sodresantoro\.com\.br\/leilao\/\d+\/lote\/\d+\/?$/;
const FOTO = /^https:\/\/photos\.sodresantoro\.com\.br\//;

/** Só cartões com link de lote da Sodré e foto do próprio site. */
export function cartoesValidos(brutos: unknown[]): CartaoSodre[] {
  const out: CartaoSodre[] = [];
  for (const b of brutos) {
    const c = b as Partial<CartaoSodre>;
    if (typeof c?.href !== "string" || typeof c.texto !== "string" || c.texto.length > 3000) continue;
    const href = c.href.split("?")[0].split("#")[0];
    if (!LOTE.test(href)) continue;
    out.push({ href, texto: c.texto, foto: typeof c.foto === "string" && FOTO.test(c.foto) ? c.foto : undefined });
  }
  return out;
}

const linhasDe = (t: string) => t.split("\n").map((l) => l.replace(/\s+/g, " ").trim()).filter(Boolean);

/** Nome de empresa ou banco numa linha curta ("SEICO ... LTDA", "BANCO PAN S.A"): quem vende. */
export function comitenteNasLinhas(ls: string[]): { origem: Origem; nome: string } | undefined {
  for (const l of ls) {
    if (l.length > 90 || /\d{2}\/\d{2}|R\$|^lance|^leil[ãa]o|km\b/i.test(l)) continue;
    const origem = origemDoComitente(l);
    if (origem) return { origem, nome: nomeDoComitente(l) };
  }
  return undefined;
}

export type CartaoExtra = { resumo: Resumo; comitente?: { origem: Origem; nome: string } };

/** Cartões que não são judiciais: título, anos, data, lance, local e, se aparecer, quem vende. */
export function lerCartoesExtra(cartoes: CartaoSodre[]): CartaoExtra[] {
  const porId = new Map(cartoes.map((c) => [/\/lote\/(\d+)/.exec(c.href)?.[1], c]));
  return lerCartoesSodre(cartoes)
    .filter((r) => !r.judicial)
    .map((r) => {
      const ls = linhasDe(porId.get(r.idExterno.replace("sodre-", ""))?.texto ?? "");
      const iTitulo = ls.indexOf(r.titulo);
      const anos = anosDoTitulo(r.titulo);
      const iLance = ls.findIndex((l) => /^Lance (inicial|atual)/i.test(l));
      const valor = iLance >= 0 ? dinheiro(ls.slice(iLance + 1).find((l) => /\d,\d{2}$/.test(l))) : undefined;
      const data = dataHora(ls.find((l) => /^\d{2}\/\d{2}\/\d{2,4}\s+\d{1,2}:\d{2}$/.test(l)));
      const doTitulo = extrairDoTexto(anos.semAnos);
      const campos = completar(
        definidos({
          data2aPraca: data,
          lanceMinimo2a: iLance >= 0 && /inicial/i.test(ls[iLance]) ? valor : undefined,
          lanceAtual: iLance >= 0 && /atual/i.test(ls[iLance]) ? valor : undefined,
          cidade: r.cidade,
          uf: r.uf,
        }),
        anos.campos,
        definidos({ marca: doTitulo.marca, modelo: doTitulo.modelo }),
      );
      const ano = anos.campos.anoFabricacao ? ` ${anos.campos.anoFabricacao}/${anos.campos.anoModelo}` : "";
      return {
        resumo: { ...r, titulo: `${anos.semAnos.trim()}${ano}`, extrajudicial: true, foraDeSP: true, campos },
        comitente: comitenteNasLinhas(ls.slice(iTitulo + 1, iLance >= 0 ? iLance : undefined)),
      };
    });
}

/** Coletor judicial com a lista que o navegador mandou; a página do lote é aberta como sempre. */
export function conectorJudicial(cartoes: CartaoSodre[]): Conector {
  const lista = lerCartoesSodre(cartoes).filter((r) => r.judicial);
  return { ...sodre, listar: async () => lista };
}

/**
 * Banco e frota com a lista do navegador. `conhecidos` = quem vende, para os carros que o radar já tem.
 * Sem vendedor reconhecido (cartão, página ou radar), o carro fica de fora: não dá para saber se é banco ou frota.
 */
export function conectorExtra(cartoes: CartaoSodre[], conhecidos: Map<string, { origem: Origem; nome: string }>): Conector {
  const itens = new Map(lerCartoesExtra(cartoes).map((c) => [c.resumo.idExterno, c]));
  return {
    slug: sodreExtra.slug,
    nome: sodreExtra.nome,
    site: sodreExtra.site,
    listar: async () => [...itens.values()].map((c) => c.resumo),
    async detalhar(r) {
      const c = itens.get(r.idExterno);
      if (!c) return [];
      let pagina: LoteColetado | undefined;
      let texto = "";
      try {
        const { html } = await baixar(r.url);
        pagina = lerDetalheSodre(html, r);
        texto = html.replace(/<[^>]+>/g, "\n");
      } catch {
        // Página recusada: segue com o cartão.
      }
      const quem = c.comitente ?? comitenteNasLinhas(linhasDe(texto).filter((l) => /ltda|s\.?\s?\/?a\b|banco|loca/i.test(l))) ?? conhecidos.get(r.idExterno);
      if (!quem) return [];
      const descricao = pagina?.descricao ?? "";
      const campos = completar(r.campos ?? {}, definidos({ km: pagina?.campos.km, comissaoPct: pagina?.campos.comissaoPct, cor: pagina?.campos.cor, combustivel: pagina?.campos.combustivel }));
      // "Outros locais": a cidade só aparece na descrição ("Arujá - SP").
      if (!campos.uf && descricao) Object.assign(campos, definidos(localNoTexto(descricao)));
      return [
        {
          idExterno: r.idExterno,
          url: r.url,
          titulo: r.titulo,
          descricao,
          fotos: pagina?.fotos.length ? pagina.fotos : r.foto ? [r.foto] : [],
          campos,
          extrajudicial: { origem: quem.origem, comitente: quem.nome, taxas: pagina?.taxas },
        },
      ];
    },
  };
}
