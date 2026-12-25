import { handleSchedule } from "@vercel/schedules";
import { revalidatePath } from "next/cache";
import { varrer } from "@/lib/coleta";

export const maxDuration = 300;

/**
 * Busca agendada na Vercel (vercel.json → schedules). Função privada: só o agendador da Vercel chama.
 * O nome do agendamento diz a fonte ("mega", "lance-judicial", "zuk", "superbid", "leiloes-judiciais", "publicjud", "degrau", "sishp", "supa", "extra" e "direta" = todos os sites daquela plataforma).
 * Cada execução cabe em 5 minutos; o que sobrar fica para a próxima.
 */
export const POST = handleSchedule(async (meta) => {
  const fonte = meta.name.replace(/^busca-/, "");
  const r = await varrer({ fontes: [fonte], prazoMs: 270_000, log: (m) => console.log(`[${meta.name}] ${m}`) });
  console.log(`[${meta.name}] fim`, JSON.stringify({ pulada: r.pulada, fipe: r.fipe, processos: r.processos, coletas: r.coletas.map((c) => [c.fonte, c.status, c.novos]) }));
  revalidatePath("/");
  revalidatePath("/coletas");
});
