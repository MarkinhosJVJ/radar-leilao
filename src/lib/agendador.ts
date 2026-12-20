const g = globalThis as unknown as { __radarAgendador?: NodeJS.Timeout };

export function agendarVarredura() {
  if (g.__radarAgendador) return;
  const horas = Number(process.env.COLETA_INTERVALO_HORAS) || 6;
  const rodar = async () => {
    try {
      const { varrer } = await import("./coleta");
      const r = await varrer({ log: (m) => console.log(`[coleta] ${m}`) });
      if (r.pulada) console.log(`[coleta] ${r.pulada}`);
    } catch (e) {
      console.error("[coleta] falhou:", (e as Error).message);
    }
  };
  // Primeira varredura 1 minuto depois de ligar; depois, no intervalo.
  setTimeout(rodar, 60_000).unref();
  g.__radarAgendador = setInterval(rodar, horas * 3_600_000);
  g.__radarAgendador.unref();
  console.log(`[coleta] varredura automática a cada ${horas}h`);
}
