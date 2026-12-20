/**
 * Agendador embutido: com o servidor ligado (npm start), varre os leiloeiros sozinho
 * a cada COLETA_INTERVALO_HORAS (padrão 6h). Na Vercel, use o agendamento chamando /api/coletar.
 * Desligue com COLETA_AUTOMATICA=0.
 */
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  if (process.env.COLETA_AUTOMATICA === "0" || process.env.VERCEL) return;
  if (process.env.NEXT_PHASE === "phase-production-build") return;
  const { agendarVarredura } = await import("./lib/agendador");
  agendarVarredura();
}
