import { extrairNumeroCNJ } from "@/lib/fontes/esaj";
import { dinheiro, extrairDoTexto, type Extraido } from "@/lib/importar/extrair";
import type { LoteColetado } from "./coleta/tipos";
import { aplicarPraca, cidadeUf, completar, definidos } from "./coleta/util";

/**
 * Leiloeiros de SP que barram acesso automático (Cloudflare) e usam a mesma plataforma:
 * busca em /lotes/veiculo e página do lote em /item/<id>/detalhes.
 * Quem abre as páginas é o Chrome da pessoa (tarefa agendada no Claude); o radar recebe o texto de cada lote.
 */
export const SITES_ITEM: Record<string, string> = {
  "alexandrepedrosaleiloeiro.com.br": "Alexandre Pedrosa Leiloeiro",
  "amleiloes.lel.br": "AM Leilões",
  "andradeleiloes.com.br": "Andrade Leilões",
  "apiceleiloes.com.br": "Ápice Leilões",
  "aragaoleiloes.com.br": "Aragão Leilões",
  "argleiloes.com.br": "ARG Leilões",
  "backleiloes.com.br": "Back Leilões",
  "bidmax.com.br": "Bidmax Leilões",
  "cardosoleiloes.com.br": "Cardoso Leilões",
  "cassianoleiloes.com.br": "Cassiano Leilões",
  "ccjleiloes.com.br": "CCJ Leilões",
  "desantileiloes.com.br": "De Santi Leilões",
  "gspleiloes.com.br": "GSP Leilões",
  "jgcargneluttileiloes.com.br": "JG Cargnelutti Leilões",
  "jocaleiloesagro.com.br": "Joca Leilões Agro",
  "lanceja.com.br": "Lance Já Leilões",
  "leiloesceruli.com.br": "Flávio Ceruli Leilões",
  "lkleiloes.com.br": "LK Leilões",
  "lottileiloes.com.br": "Lotti Leilões",
  "macedoleiloes.com.br": "Macêdo Leilões",
  "machadoleiloeiro.com.br": "Machado Leiloeiro",
  "machadoleiloes.com.br": "Machado Leilões",
  "marcellolemosleiloeiro.com.br": "Marcello Lemos Leiloeiro",
  "milanleiloes.com.br": "Milan Leilões",
  "moraesleiloes.com.br": "Moraes Leilões",
  "nossoleilao.com.br": "Nosso Leilão",
  "octavioleiloes.com.br": "Octavio Leilões",
  "oroleiloes.lel.br": "Öro Leilões",
  "plusleiloes.lel.br": "Plus Leilões",
  "portelaleiloes.com.br": "Portela Leilões",
  "realizaleiloes.com.br": "Realiza Leilões",
  "ruipintoleiloeiro.com.br": "Rui Pinto Leiloeiro",
  "sydneyleiloes.com.br": "Sydney Leilões",
  "tenleilao.com.br": "Ten Leilão",
  "tkl.com.br": "TKL Leilões",
  "tribunaleiloes.com.br": "Tribuna Leilões",
  "universodosleiloes.com.br": "Universo dos Leilões",
  "valdeirpereiraleiloeiro.com.br": "Valdeir Pereira Leiloeiro",
  "vegasleiloes.com.br": "Vegas Leilões",
  "victordortaleiloes.com.br": "Victor Dorta Leilões",
  "wmsleiloes.com.br": "WMS Leilões",
  "wspleiloes.com.br": "WSP Leilões",
  "zagoleiloes.com.br": "Zago Leilões",
};

export type Fonte = { slug: string; nome: string; site: string };

/** Domínio (com ou sem www) → leiloeiro da lista; null se não for um dos sites aceitos. */
export function fonteDoSite(host: string): Fonte | null {
  const d = host.toLowerCase().replace(/^www\./, "");
  const nome = SITES_ITEM[d];
  return nome ? { slug: d.split(".")[0], nome, site: `https://${host.toLowerCase()}` } : null;
}

/** "https://apiceleiloes.com.br/item/17948/detalhes" → fonte e id do lote; null se não for página de lote aceita. */
export function urlDeItem(url: string): { fonte: Fonte; id: string } | null {
  try {
    const u = new URL(url);
    const id = /^\/item\/(\d+)\/detalhes\/?$/.exec(u.pathname)?.[1];
    const fonte = fonteDoSite(u.hostname);
    return u.protocol === "https:" && id && fonte ? { fonte, id } : null;
  } catch {
    return null;
  }
}

export type ItemRecebido = { url: string; texto: string; fotos?: string[]; edital?: string };

/** Texto da página do lote (innerText) → veículo, ou null se não for leilão judicial. */
export function lerItemDetalhes(i: ItemRecebido): LoteColetado | null {
  const ref = urlDeItem(i.url);
  if (!ref) return null;
  const ls = i.texto
    .split("\n")
    .map((l) => l.replace(/\s+/g, " ").trim())
    .filter(Boolean);
  const texto = ls.join("\n");
  if (!ls.some((l) => /^LEIL[ÃA]O JUDICIAL$/i.test(l))) return null;

  // "Data 1º Leilão: 14/01/2027 10:00" seguido de "Lance Inicial: R$45.927,22"; no leilão único, "Data Leilão: ...".
  const praca: Extraido = {};
  ls.forEach((l, k) => {
    const m = /^Data\s*(?:([12])\s*[ºª°o]\s*)?Leil[ãa]o:\s*(.+)$/i.exec(l);
    if (!m) return;
    const lance = /^Lance Inicial:\s*(R\$.+)$/i.exec(ls[k + 1] ?? "")?.[1];
    aplicarPraca(praca, m[1] === "1" ? "1ª" : m[1] === "2" ? "2ª" : "única", m[2].replace(/\s+às\s+/i, " "), lance);
  });
  const avaliacao = dinheiro(/^Valor de Avalia[çc][ãa]o:\s*(R\$.+)$/im.exec(texto)?.[1]);
  const comissaoPct = Number(/Comiss[ãa]o:\s*(\d+(?:[.,]\d+)?)\s*%/i.exec(texto)?.[1]?.replace(",", ".")) || undefined;

  const loc = /^Cidade:\s*(.+?)\s*\/\s*([A-Z]{2})$/m.exec(texto);
  const local = loc ? cidadeUf(`${loc[1]}/${loc[2]}`) : {};
  const vara = /^Vara:\s*(.+)$/m.exec(texto)?.[1];
  const comarca = /^Comarca:\s*(.+)$/m.exec(texto)?.[1];

  const iJud = ls.findIndex((l) => /^LEIL[ÃA]O JUDICIAL$/i.test(l));
  // "Veículo Nissan March em Salto/SP": a cidade não faz parte do modelo.
  const cabecalho = (ls[iJud - 1] ?? "").replace(/\s+em\s+[^/]+\/[A-Z]{2}\s*$/i, "").replace(/^Ve[íi]culo\s+(da marca\s+)?/i, "");
  const iDet = ls.indexOf("Detalhes do Lote");
  const iFim = ls.findIndex((l, k) => k > iDet && /^(Local de Exposi[çc][ãa]o|Observa[çc][õo]es do Lote)$/i.test(l));
  const descricao = ls
    .slice(iDet + 1, iFim > iDet ? iFim : undefined)
    .filter((l) => !/^Compartilhar:?$/i.test(l))
    .join("\n");
  const localGuarda = /^Endere[çc]o:\s*(.+)$/m.exec(texto)?.[1];

  const e = completar(
    praca,
    definidos({ avaliacao, comissaoPct, vara: vara && comarca ? `${vara} - ${comarca}` : vara }),
    extrairDoTexto(`${cabecalho}\n${descricao}`),
  );
  const marcaModelo = e.marca && e.modelo ? `${e.marca} ${e.modelo}` : cabecalho;
  const ano = e.marca && e.modelo && e.anoModelo ? (e.anoFabricacao ? ` ${e.anoFabricacao}/${e.anoModelo}` : ` ${e.anoModelo}`) : "";

  const origem = new URL(i.url).origin;
  const mesmoSite = (u: string) => {
    try {
      const x = new URL(u, origem);
      return x.protocol === "https:" ? x.href : undefined;
    } catch {
      return undefined;
    }
  };

  return {
    idExterno: `${ref.fonte.slug}-${ref.id}`,
    url: `${origem}/item/${ref.id}/detalhes`,
    titulo: `${marcaModelo}${ano}`.trim() || "Veículo em leilão judicial",
    descricao,
    fotos: [...new Set((i.fotos ?? []).map(mesmoSite).filter((u): u is string => !!u))].slice(0, 20),
    editalUrl: i.edital ? mesmoSite(i.edital) : undefined,
    localGuarda,
    campos: completar(definidos({ ...local, processo: extrairNumeroCNJ(texto) ?? undefined }), e),
  };
}
