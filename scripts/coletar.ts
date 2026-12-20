/**
 * Varredura pela linha de comando (útil em cron ou GitHub Actions):
 *   npm run coletar            → todas as fontes
 *   npm run coletar -- mega zuk
 */
import { varrer } from "../src/lib/coleta";

async function main() {
  const fontes = process.argv.slice(2);
  const r = await varrer({ fontes: fontes.length ? fontes : undefined, log: (m) => console.log(m) });
  if (r.pulada) console.log(r.pulada);
  for (const c of r.coletas) console.log(`${c.fonte}: ${c.status} · ${c.novos} novos · ${c.atualizados} atualizados${c.erros.length ? ` · erros: ${c.erros.join(" | ")}` : ""}`);
  console.log(`FIPE achada para ${r.fipe} lotes · ${r.processos} processos consultados no e-SAJ`);
  process.exit(0);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
