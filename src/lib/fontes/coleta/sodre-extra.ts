import { extrairDoTexto } from "@/lib/importar/extrair";
import { nomeDoComitente, origemDoComitente } from "./comitente";
import { comNavegador } from "./navegador";
import type { Conector, LoteColetado } from "./tipos";
import { completar, definidos } from "./util";

/**
 * Sodré Santoro: carros de banco (retomados) e de locadora/frota, sem sinistro.
 * A listagem é aberta num navegador e lemos os dados que ela mesma carrega; a página do lote não é aberta.
 */
const SITE = "https://www.sodresantoro.com.br";
const lista = (categoria: string) =>
  `${SITE}/veiculos/lotes?lot_category=${encodeURIComponent(categoria)}&lot_sinister=sem+sinistro&sort=auction_date_init_asc`;

export type LoteSodre = {
  lot_id: number;
  auction_id: number;
  client_name?: string | null;
  lot_is_judicial?: boolean;
  lot_is_scrap?: boolean;
  lot_sinister?: string | null;
  lot_brand?: string | null;
  lot_model?: string | null;
  lot_description?: string | null;
  lot_tags?: string | null;
  lot_pictures?: string[] | null;
  lot_location?: string | null;
  lot_color?: string | null;
  lot_km?: number | null;
  lot_fuel?: string | null;
  lot_year_manufacture?: number | null;
  lot_year_model?: number | null;
  lot_date_end?: string | null;
  auction_date_init?: string | null;
  bid_initial?: string | null;
  bid_actual?: string | null;
  bid_has_bid?: boolean;
  lot_rate_information?: string | null;
};

const num = (s?: string | null) => Number(s) || undefined;

/** Envio dos documentos para SP (tabela das Condições de Venda). */
const SEDEX_SP = 36;

/** "Depósito de Bens: R$ 2.350,00, Logística e/ou Despachante: 2.900,00, Outros Débitos: 123,00, Sedex: ..." → soma, com o Sedex para SP */
export function taxasSodre(s: string | null | undefined): number | undefined {
  const t = s ?? "";
  const v = [
    /Dep[^:]{1,8}sito de Bens:\s*(?:R\$\s*)?([\d.]+,\d{2})/i,
    /Log[^:]{1,8}stica[^:]{0,24}:\s*(?:R\$\s*)?([\d.]+,\d{2})/i,
    /Outros D[^:]{1,8}bitos:\s*(?:R\$\s*)?([\d.]+,\d{2})/i,
  ]
    .map((re) => re.exec(t)?.[1])
    .filter((x): x is string => !!x)
    .map((x) => Number(x.replace(/\./g, "").replace(",", ".")));
  return v.length ? v.reduce((a, b) => a + b, /Sedex:/i.test(t) ? SEDEX_SP : 0) : undefined;
}

const maiusculas = (s: string) => s.toLowerCase().replace(/(^|\s)\S/g, (c) => c.toUpperCase());

const UFS = "AC|AL|AP|AM|BA|CE|DF|ES|GO|MA|MT|MS|MG|PA|PB|PR|PE|PI|RJ|RN|RS|RO|RR|SC|SP|SE|TO";

/** Sem estado no texto devolve "?" (o banco usa SP quando o campo fica vazio). */
export function localNoTexto(t: string): { cidade?: string; uf: string } {
  const m = new RegExp(`(\\p{Lu}[\\p{L}']+(?: (?:d[aeo]s? )?\\p{Lu}[\\p{L}']+)*)\\s*[/-]\\s*(${UFS})(?![\\p{L}\\d])`, "u").exec(t);
  if (m) return { cidade: m[1], uf: m[2] };
  return /bras[ií]lia/i.test(t) ? { cidade: "Brasília", uf: "DF" } : { uf: "?" };
}

export function lerLoteSodre(l: LoteSodre): LoteColetado | undefined {
  const origem = origemDoComitente(l.client_name);
  if (!origem || l.lot_is_judicial || l.lot_is_scrap || !/^sem sinistro$/i.test(l.lot_sinister ?? "")) return undefined;
  const local = /^(.+?)(?:\s+[ivx]+)?\s*\/\s*([a-z]{2})$/i.exec(l.lot_location?.trim() ?? "");
  const quando = l.lot_date_end ?? l.auction_date_init;
  const fim = quando ? new Date(`${quando.replace(" ", "T")}-03:00`) : undefined;
  const anos = [l.lot_year_manufacture, l.lot_year_model].filter(Boolean).join("/");
  const nome = [l.lot_brand, l.lot_model].filter(Boolean).join(" ").toUpperCase();
  const descricao = [l.lot_description, l.lot_tags].filter(Boolean).join("\n").replace(/\r/g, "");
  const comissao = /(\d+(?:[.,]\d+)?)\s*%/.exec(l.lot_rate_information ?? "")?.[1];
  const campos = completar(
    definidos({
      cidade: local ? maiusculas(local[1]) : undefined,
      uf: local?.[2].toUpperCase(),
      modelo: l.lot_model?.toUpperCase(),
      anoFabricacao: l.lot_year_manufacture ?? undefined,
      anoModelo: l.lot_year_model ?? undefined,
      km: l.lot_km || undefined,
      cor: l.lot_color ?? undefined,
      combustivel: l.lot_fuel ?? undefined,
      data2aPraca: fim && !Number.isNaN(fim.getTime()) ? fim : undefined,
      lanceMinimo2a: num(l.bid_initial),
      lanceAtual: l.bid_has_bid ? num(l.bid_actual) : undefined,
      comissaoPct: comissao ? Number(comissao.replace(",", ".")) : undefined,
    }),
    // Só a marca (com a grafia do radar) vem do texto; o resto o site já informa separado.
    { marca: extrairDoTexto(nome).marca ?? (l.lot_brand ? maiusculas(l.lot_brand) : undefined) },
  );
  // "Outros locais": a cidade e o estado só aparecem na descrição ("Arujá - SP", "Brasília").
  if (!campos.uf) Object.assign(campos, localNoTexto(l.lot_description ?? ""));
  return {
    idExterno: `sodre-${l.lot_id}`,
    url: `https://leilao.sodresantoro.com.br/leilao/${l.auction_id}/lote/${l.lot_id}/`,
    titulo: [nome, anos].filter(Boolean).join(" "),
    descricao,
    fotos: l.lot_pictures ?? [],
    campos,
    extrajudicial: { origem, comitente: nomeDoComitente(l.client_name!), taxas: taxasSodre(l.lot_rate_information) },
  };
}

export const sodreExtra: Conector & { _cache: Map<string, LoteColetado> } = {
  slug: "sodre-extra",
  nome: "Sodré Santoro · banco e frota",
  site: SITE,
  _cache: new Map(),
  async listar() {
    this._cache.clear();
    await comNavegador("sodresantoro.com.br", async (abrir) => {
      for (const categoria of ["carros", "utilitarios leves", "van leve"]) {
        await abrir(lista(categoria), async (page) => {
          // A página faz várias buscas (contagens, filtros): a que interessa é a que traz lotes.
          const r = await page
            .waitForResponse(
              async (x) => {
                if (!x.url().includes("/api/search-lots") || !x.ok()) return false;
                const j = await x.json().catch(() => null);
                return !!j?.results?.length;
              },
              { timeout: 40_000 },
            )
            .catch(() => null);
          const lotes = ((await r?.json())?.results ?? []) as LoteSodre[];
          for (const bruto of lotes) {
            const l = lerLoteSodre(bruto);
            if (l) this._cache.set(l.idExterno, l);
          }
        });
      }
    });
    return [...this._cache.values()].map((l) => ({
      idExterno: l.idExterno,
      url: l.url,
      titulo: l.titulo,
      judicial: false,
      extrajudicial: true,
      // Banco costuma leiloar pelo Sodré carros guardados em outros estados: entram, com aviso e frete na conta.
      foraDeSP: true,
      cidade: l.campos.cidade,
      uf: l.campos.uf,
      foto: l.fotos[0],
      campos: l.campos,
    }));
  },
  async detalhar(r) {
    const l = this._cache.get(r.idExterno);
    return l ? [l] : [];
  },
};
