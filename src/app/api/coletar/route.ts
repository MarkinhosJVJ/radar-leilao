import { after } from "next/server";
import { varrer, varreduraEmAndamento } from "@/lib/coleta";

export const maxDuration = 300;

/**
 * Dispara a varredura (para agendadores externos: Vercel, GitHub Actions, cron).
 * Exige o cabeçalho `Authorization: Bearer <CRON_SECRET>`.
 * `?fonte=mega,zuk` limita as fontes; `?esperar=1` aguarda o fim e devolve o resumo.
 */
async function disparar(req: Request) {
  const segredo = process.env.CRON_SECRET;
  if (!segredo || req.headers.get("authorization") !== `Bearer ${segredo}`) {
    return Response.json({ erro: "Não autorizado." }, { status: 401 });
  }
  if (varreduraEmAndamento()) return Response.json({ ok: true, aviso: "Já existe uma varredura em andamento." });
  const p = new URL(req.url).searchParams;
  const fontes = p.get("fonte")?.split(",").filter(Boolean);
  // Cabe no limite de tempo da função: o que sobrar fica para a próxima.
  const op = { fontes, prazoMs: 270_000 };
  if (p.get("esperar")) {
    const r = await varrer(op);
    return Response.json({ ok: true, ...r });
  }
  after(() => varrer(op).catch(() => null));
  return Response.json({ ok: true, iniciada: true }, { status: 202 });
}

export const GET = disparar;
export const POST = disparar;
