import { revalidatePath } from "next/cache";
import { receberSodre } from "@/lib/coleta";
import { cartoesValidos } from "@/lib/fontes/coleta/sodre-cartoes";
import { chaveDeEnvioValida } from "@/lib/seguranca/sessao";

export const maxDuration = 300;

/**
 * Recebe os cartões da lista da Sodré lidos pelo navegador da pessoa (favorito "Sodré ao Radar").
 * Só o que a lista mostra na tela: link, texto e foto de cada lote. O radar abre a página de cada lote.
 */
const ORIGENS = ["https://www.sodresantoro.com.br", "https://sodresantoro.com.br"];
const MAX_CARTOES = 200;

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

  let corpo: { chave?: unknown; cartoes?: unknown };
  try {
    corpo = JSON.parse(await req.text());
  } catch {
    return Response.json({ mensagem: "Envio inválido." }, { status: 400, headers: h });
  }
  if (!(await chaveDeEnvioValida(corpo.chave))) return Response.json({ mensagem: "Chave de envio inválida. Pegue o botão de novo em Coletas." }, { status: 401, headers: h });
  const cartoes = cartoesValidos(Array.isArray(corpo.cartoes) ? corpo.cartoes.slice(0, MAX_CARTOES) : []);
  if (!cartoes.length) return Response.json({ mensagem: "Nenhum lote da Sodré na tela." }, { status: 400, headers: h });

  const feitas = await receberSodre(cartoes);
  revalidatePath("/", "layout");
  const soma = (k: "encontrados" | "novos" | "atualizados") => feitas.reduce((t, c) => t + (c[k] ?? 0), 0);
  const mensagem = `Sodré: ${cartoes.length} lote(s) na tela, ${soma("encontrados")} carro(s) para o radar. ${soma("novos")} novo(s), ${soma("atualizados")} atualizado(s).`;
  return Response.json({ mensagem }, { headers: h });
}
