import { revalidatePath } from "next/cache";
import { receberDoNavegador } from "@/lib/coleta";
import type { LoteColetado } from "@/lib/fontes/coleta";
import { lerCardLoop, lerCardsGuari } from "@/lib/fontes/coleta/direta";
import { GUARI, LOOP, type Canal } from "@/lib/raiox/canais";
import { chaveDeEnvioValida } from "@/lib/seguranca/sessao";

export const maxDuration = 120;

/** Recebe os cards de venda direta que a pessoa tem na tela (favorito "Venda direta ao Radar"). Cada site só manda os dele. */
const ORIGENS: Record<string, Canal> = {
  "https://www.guariveiculos.com.br": GUARI,
  "https://guariveiculos.com.br": GUARI,
  "https://looprevenda.com.br": LOOP,
  "https://www.looprevenda.com.br": LOOP,
};
const MAX_ITENS = 200;
const MAX_CARD = 30_000;
const MAX_CORPO = 4_000_000;

const canalDaOrigem = (req: Request) => {
  const o = req.headers.get("origin") ?? "";
  return Object.hasOwn(ORIGENS, o) ? ORIGENS[o] : undefined;
};

function cors(req: Request): HeadersInit {
  return canalDaOrigem(req) ? { "Access-Control-Allow-Origin": req.headers.get("origin")!, Vary: "Origin" } : {};
}

export async function OPTIONS(req: Request) {
  return new Response(null, {
    status: 204,
    headers: { ...cors(req), "Access-Control-Allow-Methods": "POST", "Access-Control-Allow-Headers": "Content-Type" },
  });
}

export async function POST(req: Request) {
  const canal = canalDaOrigem(req);
  if (!canal) return Response.json({ mensagem: "Origem não permitida." }, { status: 403 });
  const h = cors(req);

  const bruto = await req.text();
  if (bruto.length > MAX_CORPO) return Response.json({ mensagem: "Envio grande demais." }, { status: 413, headers: h });
  let corpo: { chave?: unknown; itens?: { html?: unknown; url?: unknown; texto?: unknown; foto?: unknown; selos?: unknown }[] } | null;
  try {
    corpo = JSON.parse(bruto);
  } catch {
    return Response.json({ mensagem: "Envio inválido." }, { status: 400, headers: h });
  }
  if (!(await chaveDeEnvioValida(corpo?.chave)))
    return Response.json({ mensagem: "Chave de envio inválida. Pegue o botão de novo na aba Venda direta." }, { status: 401, headers: h });
  const recebidos = (Array.isArray(corpo?.itens) ? corpo.itens : []).filter((i) => i && typeof i === "object").slice(0, MAX_ITENS);
  if (!recebidos.length) return Response.json({ mensagem: "Nenhum carro recebido." }, { status: 400, headers: h });

  const lotes: LoteColetado[] = [];
  for (const i of recebidos) {
    if (canal === GUARI) {
      if (typeof i.html === "string" && i.html.length <= MAX_CARD) lotes.push(...lerCardsGuari(i.html));
    } else if (typeof i.url === "string" && typeof i.texto === "string" && i.texto.length <= MAX_CARD) {
      const l = lerCardLoop({ url: i.url, texto: i.texto, foto: typeof i.foto === "string" ? i.foto : undefined, selos: typeof i.selos === "string" ? i.selos.slice(0, 300) : undefined });
      if (l) lotes.push(l);
    }
  }

  const c = await receberDoNavegador(canal, lotes, recebidos.length);
  revalidatePath("/", "layout");
  const mensagem =
    `${canal.nome}: ${recebidos.length} carro(s) lidos. ` +
    `${c.novos} novo(s), ${c.atualizados} atualizado(s), ${c.ignorados} fora do radar (moto, outro estado ou não consegui ler).`;
  return Response.json({ mensagem, novos: c.novos, atualizados: c.atualizados, ignorados: c.ignorados }, { headers: h });
}
