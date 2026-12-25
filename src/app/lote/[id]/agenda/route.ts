import { arquivoAgenda } from "@/lib/agenda";
import { obterLote } from "@/lib/dados";
import { compromissoDoLote } from "@/lib/resumo-lote";
import { sessaoAtual } from "@/lib/seguranca/sessao";

/** Arquivo de agenda do leilão, com lembretes. */
export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!(await sessaoAtual())) return new Response("Entre no Radar primeiro.", { status: 401 });
  const id = Number((await params).id);
  const r = Number.isInteger(id) ? await obterLote(id) : null;
  const c = r && compromissoDoLote(r.lote, r.raiox);
  if (!c) return new Response("Este leilão já passou ou não tem data.", { status: 404 });
  return new Response(arquivoAgenda(c), {
    headers: { "Content-Type": "text/calendar; charset=utf-8", "Content-Disposition": `inline; filename="leilao-${id}.ics"`, "Cache-Control": "private, no-store" },
  });
}
