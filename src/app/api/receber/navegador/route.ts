import { revalidatePath } from "next/cache";
import { receberDoNavegador } from "@/lib/coleta";
import type { LoteColetado } from "@/lib/fontes/coleta";
import { chaveDeEnvioValida } from "@/lib/seguranca/sessao";
import { fonteDoSite, lerItemDetalhes, urlDeItem, type ItemRecebido } from "@/lib/fontes/navegador";

export const maxDuration = 120;

/**
 * Recebe os lotes que o Chrome da pessoa leu nos leiloeiros que barram acesso automático
 * (tarefa agendada no Claude, 8h e 18h). Só aceita páginas /item/<id>/detalhes dos sites da lista,
 * enviadas pelo próprio site; o radar relê o texto e aplica os mesmos filtros da coleta.
 */
const MAX_ITENS = 80;
const MAX_TEXTO = 60_000;

function origemAceita(req: Request): string | null {
  const o = req.headers.get("origin");
  if (!o) return null;
  try {
    const u = new URL(o);
    return u.protocol === "https:" && fonteDoSite(u.hostname) ? o : null;
  } catch {
    return null;
  }
}

function cors(req: Request): HeadersInit {
  const o = origemAceita(req);
  return o ? { "Access-Control-Allow-Origin": o, Vary: "Origin" } : {};
}

export async function OPTIONS(req: Request) {
  return new Response(null, {
    status: 204,
    headers: { ...cors(req), "Access-Control-Allow-Methods": "POST", "Access-Control-Allow-Headers": "Content-Type" },
  });
}

export async function POST(req: Request) {
  const origem = origemAceita(req);
  if (!origem) return Response.json({ mensagem: "Origem não permitida." }, { status: 403 });
  const h = cors(req);
  const host = new URL(origem).hostname;
  const fonte = fonteDoSite(host)!;

  let corpo: { chave?: unknown; itens?: Partial<ItemRecebido>[] };
  try {
    corpo = JSON.parse(await req.text());
  } catch {
    return Response.json({ mensagem: "Envio inválido." }, { status: 400, headers: h });
  }
  if (!(await chaveDeEnvioValida(corpo.chave))) return Response.json({ mensagem: "Chave de envio inválida. Pegue o botão de novo em Coletas." }, { status: 401, headers: h });
  const recebidos = (corpo.itens ?? []).slice(0, MAX_ITENS);
  if (!recebidos.length) return Response.json({ mensagem: "Nenhum lote recebido." }, { status: 400, headers: h });

  const lotes: LoteColetado[] = [];
  for (const i of recebidos) {
    if (typeof i.url !== "string" || typeof i.texto !== "string" || i.texto.length > MAX_TEXTO) continue;
    // Cada site só manda lotes dele mesmo.
    if (urlDeItem(i.url)?.fonte.slug !== fonte.slug) continue;
    const fotos = Array.isArray(i.fotos) ? i.fotos.filter((f): f is string => typeof f === "string") : undefined;
    const l = lerItemDetalhes({ url: i.url, texto: i.texto, fotos, edital: typeof i.edital === "string" ? i.edital : undefined });
    if (l) lotes.push(l);
  }

  const c = await receberDoNavegador(fonte, lotes, recebidos.length);
  revalidatePath("/", "layout");
  const mensagem =
    `${fonte.nome}: ${recebidos.length} lote(s) lidos, ${lotes.length} judiciais. ` +
    `${c.novos} novo(s), ${c.atualizados} atualizado(s), ${c.ignorados} fora do radar.`;
  return Response.json({ mensagem, ...c }, { headers: h });
}
