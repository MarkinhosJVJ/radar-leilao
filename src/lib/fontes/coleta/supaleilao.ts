import * as cheerio from "cheerio";
import { extrairNumeroCNJ } from "@/lib/fontes/esaj";
import { extrairDoTexto, type Extraido } from "@/lib/importar/extrair";
import { baixar } from "./http";
import type { Conector, LoteColetado, Resumo } from "./tipos";
import { cidadeUf, completar, definidos } from "./util";

/**
 * Plataforma React + Supabase (Big Leilão, Coimbra, Picelli, Zaccarino...): cada leiloeiro tem a
 * própria API em api.<domínio>/rest/v1. A chave pública (sb_publishable_...) vem no JavaScript do
 * site; a lemos a cada coleta, então nada fica guardado aqui.
 */

export type LoteSupa = {
  id: string;
  title: string;
  description?: string | null;
  featured_image_url?: string | null;
  evaluation_value?: number | null;
  judicial_process_number?: string | null;
  judicial_court?: string | null;
  address?: string | null;
  status?: string;
  category?: { name?: string } | null;
  city?: { name?: string } | null;
  state?: { code?: string } | null;
  lot_phases?: { phase_order: number; announced_value: number | null }[];
  auctions?: {
    status?: string;
    auction_type?: string;
    subtitle?: string | null;
    auction_phases?: { name?: string; end_date?: string | null; phase_order: number }[];
  } | null;
};

const CAMPOS =
  "id,title,description,featured_image_url,evaluation_value,judicial_process_number,judicial_court,address,status," +
  "category:categories(name),city:cities(name),state:states(code),lot_phases(phase_order,announced_value)," +
  "auctions!fk_lots_auction_id!inner(status,auction_type,subtitle,auction_phases(name,end_date,phase_order))";

const VEICULO = /autom[óo]vel|utilit[áa]rio|ve[íi]culo|carro/i;

function semHtml(s: string | null | undefined): string {
  return cheerio
    .load(`<div>${(s ?? "").replace(/<br\s*\/?>|<\/(p|h\d|li)>/gi, "\n")}</div>`)("div")
    .text()
    .replace(/[ \t\u00a0]+/g, " ")
    .replace(/\n\s*/g, "\n")
    .trim();
}

/** Lote da API → lote do radar (ou nada: não judicial, encerrado, simulado, não é carro). */
export function lerLoteSupa(l: LoteSupa, site: string, agora = new Date()): LoteColetado | undefined {
  const a = l.auctions;
  if (!a || !/judicial/i.test(a.auction_type ?? "") || /extra/i.test(a.auction_type ?? "")) return undefined;
  if (l.status && !["aberto", "futuro"].includes(l.status)) return undefined;
  if (/simulad/i.test(l.title)) return undefined;
  if (!VEICULO.test(l.category?.name ?? "")) return undefined;

  // Datas: a maior data de encerramento de cada fase. Valores: lance anunciado de cada fase.
  const fim = new Map<number, Date>();
  for (const f of a.auction_phases ?? []) {
    const d = f.end_date ? new Date(f.end_date) : undefined;
    if (d && !Number.isNaN(+d) && (!fim.has(f.phase_order) || d > fim.get(f.phase_order)!)) fim.set(f.phase_order, d);
  }
  if (![...fim.values()].some((d) => d > agora)) return undefined;
  const valor = new Map((l.lot_phases ?? []).map((p) => [p.phase_order, p.announced_value ?? undefined]));
  const fases = [...new Set([...fim.keys(), ...valor.keys()])].sort((x, y) => x - y);
  const pracas: Extraido =
    fases.length >= 2
      ? { data1aPraca: fim.get(fases[0]), lanceMinimo1a: valor.get(fases[0]), data2aPraca: fim.get(fases[1]), lanceMinimo2a: valor.get(fases[1]) }
      : { data2aPraca: fim.get(fases[0]), lanceMinimo2a: valor.get(fases[0]) };

  const descricao = semHtml(l.description);
  const campos = completar(
    definidos({
      processo: extrairNumeroCNJ(l.judicial_process_number) ?? extrairNumeroCNJ(descricao) ?? undefined,
      vara: l.judicial_court?.trim() || a.subtitle?.trim() || undefined,
      cidade: l.city?.name ?? cidadeUf(l.address ?? undefined).cidade,
      uf: l.state?.code ?? cidadeUf(l.address ?? undefined).uf,
      avaliacao: l.evaluation_value ?? undefined,
    }),
    definidos(pracas),
    extrairDoTexto(`${l.title}\n${descricao}`),
  );
  return {
    idExterno: l.id,
    url: `${site}/lote/${l.id}`,
    titulo: l.title.replace(/\s+/g, " ").trim(),
    descricao,
    fotos: l.featured_image_url ? [l.featured_image_url] : [],
    localGuarda: l.address ?? undefined,
    campos,
  };
}

/** Lê do site o endereço da API e a chave pública. */
async function acesso(site: string): Promise<{ api: string; chave: string }> {
  const { html, url } = await baixar(`${site}/`);
  const js = /src="([^"]*\/assets\/index-[^"]+\.js)"/.exec(html)?.[1];
  if (!js) throw new Error("JavaScript do site não encontrado");
  const { html: codigo } = await baixar(new URL(js, url).toString(), { accept: "*/*" });
  const chave = /sb_publishable_[A-Za-z0-9_-]+/.exec(codigo)?.[0] ?? /eyJ[\w-]+\.eyJ[\w-]+\.[\w-]+/.exec(codigo)?.[0];
  const api = /https:\/\/api\.[a-z0-9.-]+/.exec(codigo.replace(/https:\/\/api\.whatsapp\.com/g, ""))?.[0];
  if (!chave || !api) throw new Error("API do site não encontrada");
  return { api, chave };
}

export function conectorSupa(slug: string, nome: string, site: string): Conector & { _cache: Map<string, LoteColetado> } {
  return {
    slug,
    nome,
    site,
    _cache: new Map(),
    async listar() {
      this._cache.clear();
      const { api, chave } = await acesso(site);
      const itens: Resumo[] = [];
      for (let pagina = 0; pagina < 10; pagina++) {
        const q = `select=${encodeURIComponent(CAMPOS)}&status=in.(aberto,futuro)&auctions.status=in.(aberto,futuro)&order=id&limit=200&offset=${pagina * 200}`;
        const res = await fetch(`${api}/rest/v1/lots?${q}`, {
          headers: { apikey: chave, Authorization: `Bearer ${chave}`, Accept: "application/json" },
          signal: AbortSignal.timeout(30_000),
          cache: "no-store",
        });
        if (!res.ok) throw new Error(`${new URL(api).host} respondeu ${res.status}`);
        const lotes = (await res.json()) as LoteSupa[];
        for (const l of lotes) {
          const lote = lerLoteSupa(l, site);
          if (!lote) continue;
          lote.idExterno = `${slug}-${lote.idExterno}`;
          this._cache.set(lote.idExterno, lote);
          itens.push({ idExterno: lote.idExterno, url: lote.url, titulo: lote.titulo, judicial: true, cidade: lote.campos.cidade, uf: lote.campos.uf, foto: lote.fotos[0], campos: lote.campos });
        }
        if (lotes.length < 200) break;
      }
      return itens;
    },
    async detalhar(r) {
      const l = this._cache.get(r.idExterno);
      return l ? [l] : [];
    },
  };
}

const SITES_SUPA: [dominio: string, nome: string][] = [
  ["argonetworkleiloes.com.br", "Argo Network Leilões"],
  ["bigleilao.com.br", "Big Leilão"],
  ["coimbraleiloes.com.br", "Coimbra Leilões"],
  ["cunhaleiloeiro.com.br", "Cunha Leiloeiro"],
  ["darioleiloes.com.br", "Dario Leilões"],
  ["dbmleiloes.com.br", "DBM Leilões"],
  ["drleiloes.com.br", "DR Leilões"],
  ["faroonline.com.br", "Faro Online"],
  ["fvleiloes.com.br", "FV Leilões"],
  ["omcleiloes.com.br", "OMC Leilões"],
  ["ouroleiloes.com.br", "Ouro Leilões"],
  ["picellileiloes.com.br", "Picelli Leilões"],
  ["polileiloes.com.br", "Poli Leilões"],
  ["rocketleiloes.com.br", "Rocket Leilões"],
  ["savoyleiloes.com.br", "Savoy Leilões"],
  ["shiokawaleiloes.com.br", "Shiokawa Leilões"],
  ["zaccarino.com.br", "Zaccarino Leilões"],
];

export const SUPA = SITES_SUPA.map(([d, n]) => conectorSupa(d, n, `https://www.${d}`));
