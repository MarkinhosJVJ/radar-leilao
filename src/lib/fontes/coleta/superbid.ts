import { extrairNumeroCNJ } from "@/lib/fontes/esaj";
import { extrairDoTexto, type Extraido } from "@/lib/importar/extrair";
import { normalizar } from "@/lib/raiox/texto";
import { baixar } from "./http";
import type { Conector, LoteColetado, Resumo } from "./tipos";
import { cidadeUf, completar, definidos } from "./util";

/**
 * Superbid (S4B Digital): marketplace usado por dezenas de leiloeiros ("lojas"), cada um com o próprio
 * site white-label (hastasp.com.br, rmoyses.com.br, rmcleiloes.com.br...). Uma única consulta à API
 * pública de ofertas traz os lotes judiciais de carros e motos de todas as lojas, com as praças.
 */

const API = "https://offer-query.superbid.net/offers/";
export const SITE = "https://www.superbid.net";

/** Loja da Superbid → site do leiloeiro (do diretório de leiloarias de SP). */
const LOJAS: Record<number, [string, string]> = {
  801: ["duarteleiloes.com.br", "Duarte Leilões"],
  804: ["balboleiloes.com.br", "Balbo Leilões"],
  2141: ["rmoyses.com.br", "Renato Moysés Leilões"],
  2281: ["schanzerleiloes.com.br", "Schanzer Leilões"],
  16058: ["dantasleiloes.com.br", "Dantas Leilões"],
  16061: ["mgrleiloes.com.br", "MGR Leilões"],
  16064: ["megavaleleiloes.com.br", "Mega Vale Leilões"],
  16066: ["ferrarileiloes.com.br", "Ferrari Leilões"],
  16070: ["fernandafreireleiloes.com.br", "Fernanda Freire Leilões"],
  16072: ["jhleiloes.com.br", "JH Leilões"],
  16075: ["manrubialeiloes.com.br", "Manrubia Leilões"],
  16080: ["ghvmleiloes.com.br", "GHVM Leilões"],
  16089: ["nextleiloes.com.br", "Next Leilões"],
  16091: ["totalleiloes.com.br", "Total Leilões"],
  16104: ["pegoraroleiloes.com.br", "Pegoraro Leilões"],
  16108: ["guinchofederalleiloes.com.br", "Guincho Federal Leilões"],
  16111: ["ipirangaleiloes.com.br", "Ipiranga Leilões"],
  16118: ["adelanepedrozoleiloes.com.br", "Adelane Pedrozo Leilões"],
  16123: ["kielleiloes.com.br", "Kiel Leilões"],
  16131: ["bbmnetleiloes.com.br", "BBMNet Leilões"],
  16137: ["nogueiraleiloes.com.br", "Nogueira Leilões"],
  16146: ["hastasp.com.br", "Hasta SP"],
  16147: ["npleiloes.com.br", "NP Leilões"],
  16161: ["rmcleiloes.com.br", "RMC Leilões"],
  16184: ["acostaleiloes.com.br", "Alexander Costa Leilões"],
  16189: ["kronberg.lel.br", "PK Leiloaria Digital"],
  16204: ["olivirogerioleiloes.com.br", "Olivi Rogério Leilões"],
  16274: ["casaleiloeira.com.br", "Casa Leiloeira"],
  16154: ["pagliarinileiloes.com.br", "Pagliarini Leilões"],
  16171: ["bnleiloes.com.br", "BN Leilões"],
  16181: ["planoleiloes.com.br", "Plano Leilões"],
  16208: ["milanileiloes.com.br", "Milani Leilões"],
  16218: ["euamoleilao.com.br", "Eu Amo Leilão"],
  16225: ["cianacionalleiloes.com.br", "Cia Nacional Leilões"],
  16239: ["correaleiloes.com.br", "Corrêa Leilões"],
  16244: ["jrfleiloes.com.br", "JRF Leilões"],
  16247: ["presottoleiloes.com.br", "Presotto Leilões"],
  16253: ["dilsonmoreira.com.br", "Dilson Moreira Leilões"],
  16290: ["csleiloes.com.br", "CS Leilões"],
  16347: ["superlojao.net", "Super Lojão"],
  16349: ["gaialeiloes.com.br", "Gaia Leilões"],
  16356: ["paulobrasil.net.br", "Paulo Brasil Leilões"],
};

type Estagio = { endDate?: string; initialBidValue?: number; isActive?: boolean };
export type OfertaSuperbid = {
  id: number;
  endDate?: string;
  price?: number;
  store?: { id: number; name?: string } | null;
  auction?: { id: number; desc?: string; judicialPracaDescription?: string | null; subMarketplaces?: { subMarketplaceDesc: string }[] };
  eventPipeline?: { stages?: Estagio[] } | null;
  seller?: { name?: string; city?: string } | null;
  offerDescription?: { offerDescription?: string };
  product?: {
    shortDesc?: string;
    detailedDescription?: string;
    location?: { city?: string; state?: string } | null;
    galleryJson?: { link?: string; type?: string }[];
  };
};

/** "2027-01-14 14:00:00" (hora de Brasília) → Date */
export function data(s: string | undefined): Date | undefined {
  if (!s || !/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}/.test(s)) return undefined;
  const d = new Date(`${s.replace(" ", "T").slice(0, 19)}-03:00`);
  return Number.isNaN(d.getTime()) ? undefined : d;
}

export function semHtml(s: string | undefined): string {
  return (s ?? "")
    .replace(/<br\s*\/?>|<\/p>|<\/li>/gi, "\n")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/[ \t]+/g, " ")
    .replace(/\n\s*/g, "\n")
    .trim();
}

export function slugUrl(s: string): string {
  return normalizar(s).replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 80);
}

/** Praças: o "pipeline" do evento tem uma etapa por praça, com data de fim e lance inicial. */
function pracas(o: OfertaSuperbid): Extraido {
  const etapas = (o.eventPipeline?.stages ?? []).filter((e) => data(e.endDate));
  const c: Extraido = {};
  if (etapas.length >= 2) {
    c.data1aPraca = data(etapas[0].endDate);
    c.lanceMinimo1a = etapas[0].initialBidValue;
    c.data2aPraca = data(etapas.at(-1)!.endDate);
    c.lanceMinimo2a = etapas.at(-1)!.initialBidValue;
  } else {
    const fim = data(etapas[0]?.endDate ?? o.endDate);
    const valor = etapas[0]?.initialBidValue ?? o.price;
    // "1º Praça" sem a segunda no pipeline: fica como 1ª; praça única/2ª: vale como 2ª.
    if (/1/.test(o.auction?.judicialPracaDescription ?? "")) {
      c.data1aPraca = fim;
      c.lanceMinimo1a = valor;
    } else {
      c.data2aPraca = fim;
      c.lanceMinimo2a = valor;
    }
  }
  return definidos(c);
}

/** Leiloeiro dono da loja em que a oferta está. */
export function leiloeiroDaLoja(o: OfertaSuperbid): LoteColetado["leiloeiro"] {
  const loja = o.store?.id ? LOJAS[o.store.id] : undefined;
  if (loja) return { slug: loja[0], nome: loja[1], site: `https://www.${loja[0]}` };
  if (!o.store?.name) return undefined;
  return {
    slug: `superbid-${o.store.id}`,
    nome: o.store.name.replace(/\b\p{L}+/gu, (w) => w[0] + w.slice(1).toLowerCase()),
    site: `${SITE}/loja-oficial/${slugUrl(o.store.name)}-${o.store.id}`,
  };
}

/** Oferta da API → lote do radar (ou nada se não for judicial / não for de SP). */
export function lerOfertaSuperbid(o: OfertaSuperbid): LoteColetado | undefined {
  const judicial = (o.auction?.subMarketplaces ?? []).some((s) => /judicial/i.test(s.subMarketplaceDesc));
  if (!judicial) return undefined;
  const local = cidadeUf(o.product?.location?.city);
  if (!local.cidade && o.seller?.city && /s[ãa]o paulo/i.test(o.seller.name ?? "")) Object.assign(local, { cidade: o.seller.city, uf: "SP" });
  const uf = local.uf ?? (/s[ãa]o paulo/i.test(o.product?.location?.state ?? "") ? "SP" : undefined);
  const titulo = (o.product?.shortDesc ?? "").replace(/^ve[íi]culo:?\s*(marca\/modelo:\s*)?/i, "").trim();
  // A categoria "carros & motos" às vezes traz imóvel ou direitos sobre imóvel.
  if (/\bim[óo]ve(l|is)\b|\bmatr[íi]cula\s+n?[º°.]?\s*\d/i.test(titulo)) return undefined;
  const descricao = semHtml(o.product?.detailedDescription || o.offerDescription?.offerDescription);
  const vara = o.auction?.desc?.trim();
  const texto = `${titulo}\n${descricao}\n${vara ?? ""}`;
  const processo = extrairNumeroCNJ(texto) ?? undefined;
  const avaliacao = /avalia[çc][ãa]o[^R]{0,80}R\$\s*([\d.]+,\d{2})/i.exec(descricao)?.[1];
  const campos = completar(
    definidos({ cidade: local.cidade, uf, processo, vara: /vara|ju[ií]zo|juizado|foro|comarca/i.test(vara ?? "") ? vara : undefined }),
    pracas(o),
    avaliacao ? { avaliacao: Number(avaliacao.replace(/\./g, "").replace(",", ".")) } : undefined,
    extrairDoTexto(texto),
  );
  return {
    idExterno: `superbid-${o.id}`,
    url: `${SITE}/oferta/${slugUrl(titulo || "lote")}-${o.id}`,
    titulo: titulo || "Veículo",
    descricao,
    fotos: (o.product?.galleryJson ?? []).filter((f) => f.type !== "video" && f.link).map((f) => f.link!),
    campos,
    leiloeiro: leiloeiroDaLoja(o),
  };
}

/** Página da API. `segmento`: Judicial, Corporativo ou PME. */
export function urlPagina(p: number, segmento = "Judicial") {
  const q = new URLSearchParams({
    filter: `product.productType.description:carros-motos;auction.subMarketplaces.subMarketplaceDesc:${segmento}`,
    locale: "pt_BR",
    orderBy: "endDate:asc",
    pageNumber: String(p),
    pageSize: "100",
    portalId: "[2,15]",
    requestOrigin: "marketplace",
    searchType: "opened",
    timeZoneId: "America/Sao_Paulo",
  });
  return `${API}?${q}`;
}

export const superbid: Conector & { _cache: Map<string, LoteColetado> } = {
  slug: "superbid",
  nome: "Superbid (vários leiloeiros)",
  site: SITE,
  _cache: new Map(),
  async listar() {
    this._cache.clear();
    const itens: Resumo[] = [];
    for (let p = 1; p <= 20; p++) {
      const { html } = await baixar(urlPagina(p), { accept: "application/json" });
      const j = JSON.parse(html) as { offers?: OfertaSuperbid[] };
      const ofertas = j.offers ?? [];
      for (const o of ofertas) {
        const l = lerOfertaSuperbid(o);
        if (!l) continue;
        this._cache.set(l.idExterno, l);
        itens.push({
          idExterno: l.idExterno,
          url: l.url,
          titulo: l.titulo,
          judicial: true,
          cidade: l.campos.cidade,
          uf: l.campos.uf,
          foto: l.fotos[0],
          campos: l.campos,
        });
      }
      if (ofertas.length < 100) break;
    }
    return itens;
  },
  // A API já traz tudo; não precisa abrir a página do lote.
  async detalhar(r) {
    const l = this._cache.get(r.idExterno);
    return l ? [l] : [];
  },
};
