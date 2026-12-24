import { extrairDoTexto } from "@/lib/importar/extrair";
import { baixar } from "./http";
import { nomeDoComitente, origemDoComitente } from "./comitente";
import { data, leiloeiroDaLoja, semHtml, SITE, slugUrl, urlPagina, type OfertaSuperbid } from "./superbid";
import type { Conector, LoteColetado, Resumo } from "./tipos";
import { cidadeUf, completar, definidos } from "./util";

/** Superbid: carros de banco e de frota de empresa em SP (leilões que não são judiciais). */

type Prop = { id?: string; value?: string | null };
export type OfertaCorporativa = OfertaSuperbid & {
  totalBids?: number;
  auction?: OfertaSuperbid["auction"] & { modalityDesc?: string };
  offerDetail?: { initialBidValue?: number };
  product?: OfertaSuperbid["product"] & {
    subCategory?: { description?: string; category?: { description?: string } };
    template?: { groups?: { properties?: Prop[] }[] };
  };
};

const FORA = /sucata|sinistrad|ambul[âa]ncia|cole[çc]|ferramenta|pe[çc]as/i;

/** "FIAT STRADA CS, 2021/2022, Placa FINAL 2 (SP),  (Ref.: 900403)" → "FIAT STRADA CS 2021/2022" */
export function tituloLimpo(s: string): string {
  return s
    .replace(/\(Ref\.?:[^)]*\)/gi, "")
    .replace(/,?\s*Placa\s+(FINAL\s+)?\w+(\s*\([A-Z]{2}\))?/gi, "")
    .replace(/[-\s]*\bID:?\s*#.*$/i, "")
    .replace(/¿/g, "-")
    .replace(/,\s*(\d{4}\/\d{4})/, " $1")
    .replace(/[\s,;-]+$/, "")
    .replace(/\s+/g, " ")
    .trim();
}

export function lerOfertaCorporativa(o: OfertaCorporativa): LoteColetado | undefined {
  if ((o.auction?.subMarketplaces ?? []).some((s) => /judicial/i.test(s.subMarketplaceDesc))) return undefined;
  // "Tomada de preço" é venda com valor fixo, perto do mercado: não é leilão.
  if (/tomada de pre/i.test(o.auction?.modalityDesc ?? "")) return undefined;
  const comitente = o.seller?.name?.trim();
  const origem = origemDoComitente(comitente);
  if (!comitente || !origem) return undefined;
  const cat = o.product?.subCategory;
  if (cat?.category?.description !== "Carros" || FORA.test(cat.description ?? "") || FORA.test(o.product?.shortDesc ?? "")) return undefined;
  const local = cidadeUf(o.product?.location?.city);
  const uf = local.uf ?? (/s[ãa]o paulo/i.test(o.product?.location?.state ?? "") ? "SP" : undefined);
  if (uf !== "SP") return undefined;

  const titulo = tituloLimpo(o.product?.shortDesc ?? "");
  const descricao = semHtml(o.product?.detailedDescription);
  const props = new Map((o.product?.template?.groups ?? []).flatMap((g) => g.properties ?? []).map((p) => [p.id, p.value?.trim()]));
  const ano = (id: string) => {
    const n = Number(props.get(id));
    return n >= 1950 && n < 2100 ? n : undefined;
  };
  const inicial = o.offerDetail?.initialBidValue || o.price;
  const teveLance = (o.totalBids ?? 0) > 0 || (!!o.price && !!inicial && o.price > inicial);
  const campos = completar(
    definidos({
      cidade: local.cidade,
      uf,
      data2aPraca: data(o.endDate),
      lanceMinimo2a: inicial,
      lanceAtual: teveLance ? o.price : undefined,
      anoFabricacao: ano("anofabricacao"),
      anoModelo: ano("anomodelo"),
    }),
    extrairDoTexto(`${titulo}\n${descricao}`),
  );
  // Fora do processo judicial: números e varas achados no texto não valem.
  delete campos.processo;
  delete campos.vara;
  delete campos.data1aPraca;
  delete campos.lanceMinimo1a;
  // "Quilometragem acima de: 9.999.999.999" = não lida.
  if (campos.km && campos.km > 999_999) delete campos.km;
  return {
    idExterno: `superbid-${o.id}`,
    url: `${SITE}/oferta/${slugUrl(titulo || "lote")}-${o.id}`,
    titulo: titulo || "Veículo",
    descricao,
    fotos: (o.product?.galleryJson ?? []).filter((f) => f.type !== "video" && f.link).map((f) => f.link!),
    campos,
    leiloeiro: leiloeiroDaLoja(o) ?? { slug: "superbid", nome: "Superbid", site: SITE },
    extrajudicial: { origem, comitente: nomeDoComitente(comitente) },
  };
}

export const superbidExtra: Conector & { _cache: Map<string, LoteColetado> } = {
  slug: "superbid-extra",
  nome: "Superbid · banco e frota",
  site: SITE,
  _cache: new Map(),
  async listar() {
    this._cache.clear();
    const itens: Resumo[] = [];
    for (const segmento of ["Corporativo", "PME"]) {
      for (let p = 1; p <= 15; p++) {
        const { html } = await baixar(urlPagina(p, segmento), { accept: "application/json" });
        const ofertas = (JSON.parse(html) as { offers?: OfertaCorporativa[] }).offers ?? [];
        for (const o of ofertas) {
          const l = lerOfertaCorporativa(o);
          if (!l || this._cache.has(l.idExterno)) continue;
          this._cache.set(l.idExterno, l);
          itens.push({
            idExterno: l.idExterno,
            url: l.url,
            titulo: l.titulo,
            judicial: false,
            extrajudicial: true,
            cidade: l.campos.cidade,
            uf: l.campos.uf,
            foto: l.fotos[0],
            campos: l.campos,
          });
        }
        if (ofertas.length < 100) break;
      }
    }
    return itens;
  },
  async detalhar(r) {
    const l = this._cache.get(r.idExterno);
    return l ? [l] : [];
  },
};
