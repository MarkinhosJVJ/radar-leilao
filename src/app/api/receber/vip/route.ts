import { revalidatePath } from "next/cache";
import { receberDoNavegador } from "@/lib/coleta";
import type { LoteColetado } from "@/lib/fontes/coleta";
import { chaveDeEnvioValida } from "@/lib/seguranca/sessao";
import { lerLoteVip, urlDoVip, VIP } from "@/lib/fontes/vip";

export const maxDuration = 120;

/**
 * Recebe os lotes do Leilão VIP lidos pelo navegador da pessoa (botão "Enviar ao Radar" nos favoritos).
 * Só aceita páginas de lote do leilaovip.com.br; o radar relê o HTML e aplica os mesmos filtros da coleta.
 */
const ORIGENS = ["https://www.leilaovip.com.br", "https://leilaovip.com.br"];
const MAX_ITENS = 80;
const MAX_HTML = 300_000;

function cors(req: Request): HeadersInit {
  const o = req.headers.get("origin") ?? "";
  return ORIGENS.includes(o) ? { "Access-Control-Allow-Origin": o, Vary: "Origin" } : {};
}

export async function OPTIONS(req: Request) {
  return new Response(null, {
    status: 204,
    headers: { ...cors(req), "Access-Control-Allow-Methods": "POST", "Access-Control-Allow-Headers": "Content-Type" },
  });
}

export async function POST(req: Request) {
  const h = cors(req);
  const origem = req.headers.get("origin");
  if (origem && !ORIGENS.includes(origem)) return Response.json({ mensagem: "Origem não permitida." }, { status: 403 });

  let corpo: { chave?: unknown; itens?: { url?: unknown; html?: unknown }[] };
  try {
    corpo = JSON.parse(await req.text());
  } catch {
    return Response.json({ mensagem: "Envio inválido." }, { status: 400, headers: h });
  }
  if (!(await chaveDeEnvioValida(corpo.chave))) return Response.json({ mensagem: "Chave de envio inválida. Pegue o botão de novo em Coletas." }, { status: 401, headers: h });
  const recebidos = (corpo.itens ?? []).slice(0, MAX_ITENS);
  const lotes: LoteColetado[] = [];
  for (const i of recebidos) {
    if (typeof i.url !== "string" || typeof i.html !== "string" || !urlDoVip(i.url) || i.html.length > MAX_HTML) continue;
    const l = lerLoteVip(i.url, i.html);
    if (l) lotes.push(l);
  }
  if (!recebidos.length) return Response.json({ mensagem: "Nenhum lote recebido." }, { status: 400, headers: h });

  const c = await receberDoNavegador(VIP, lotes, recebidos.length);
  revalidatePath("/", "layout");
  const mensagem =
    `${recebidos.length} lote(s) lidos, ${lotes.length} judiciais. ` +
    `${c.novos} novo(s), ${c.atualizados} atualizado(s), ${c.ignorados} fora do radar (não judicial, não carro ou fora de SP).`;
  return Response.json({ mensagem, ...c }, { headers: h });
}
