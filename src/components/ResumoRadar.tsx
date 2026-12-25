import Link from "next/link";
import { ABA_DIRETA, diaSP, horaSP, proximoLeilao, rotuloDia, somarDias, urlFiltros, type LoteComRaioX } from "@/lib/filtros";
import { tituloLimpo } from "@/lib/titulo";
import { VEREDITO } from "./Veredito";

/** Os leilões de hoje (ou, se não houver, do próximo dia que tiver), com horário: os três primeiros e o caminho para todos. */
export function ProximosLeiloes({ itens, base = "/" }: { itens: LoteComRaioX[]; base?: string }) {
  const direta = base === ABA_DIRETA;
  const agora = new Date();
  const hoje = diaSP(agora);
  const comData = itens
    .map((i) => ({ i, d: proximoLeilao(i) }))
    .filter((x): x is { i: LoteComRaioX; d: Date } => !!x.d && x.d.getTime() >= agora.getTime() - 6 * 3_600_000)
    .sort((a, b) => a.d.getTime() - b.d.getTime());
  const deHoje = comData.filter((x) => diaSP(x.d) === hoje);
  const dia = deHoje.length ? hoje : comData[0] ? diaSP(comData[0].d) : null;
  if (!dia) return null;
  const lista = comData.filter((x) => diaSP(x.d) === dia);
  const semana = comData.filter((x) => diaSP(x.d) <= somarDias(hoje, 6)).length;
  const r = rotuloDia(dia, hoje);
  const quando = r === "Hoje" || r === "Amanhã" ? r.toLowerCase() : r;
  // Recomendados primeiro; dentro disso, por horário.
  const ordem = { recomendado: 0, atencao: 1, nao_recomendado: 2 } as const;
  const destaque = [...lista].sort((a, b) => ordem[a.i.raiox.veredito] - ordem[b.i.raiox.veredito]).slice(0, 3);

  return (
    <section className="rounded-lg border-l-[6px] border-faixa bg-white px-4 py-3" aria-label={direta ? "Próximas ofertas" : "Próximos leilões"}>
      <div className="flex flex-wrap items-baseline justify-between gap-x-4">
        <h2 className="font-titulo text-xl font-bold">
          {direta
            ? `${deHoje.length ? "Encerra hoje" : `Próximo encerramento: ${quando}`}, com ${lista.length} ${lista.length === 1 ? "carro" : "carros"}`
            : deHoje.length ? `Hoje tem ${lista.length} ${lista.length === 1 ? "leilão" : "leilões"}` : `Hoje não tem leilão. Próximo: ${quando}, com ${lista.length}`}
        </h2>
        <p className="text-sm text-slate-600">{semana} nos próximos 7 dias</p>
      </div>
      <ul className="mt-1">
        {destaque.map(({ i, d }) => (
          <li key={i.lote.id}>
            <Link href={`/lote/${i.lote.id}`} className="flex min-h-11 items-center gap-3 hover:text-marca sm:min-h-9">
              <span className="w-14 shrink-0 font-bold">{horaSP(d)}</span>
              <span className={`size-2.5 shrink-0 rounded-full ${VEREDITO[i.raiox.veredito].ponto}`} role="img" aria-label={VEREDITO[i.raiox.veredito].titulo} />
              <span className="truncate">{tituloLimpo(i.lote)}</span>
              <span className="ml-auto hidden shrink-0 text-sm text-slate-600 sm:inline">{i.lote.cidade ?? i.leiloeiro}</span>
            </Link>
          </li>
        ))}
      </ul>
      {lista.length > destaque.length && (
        <Link href={urlFiltros({ dia: [dia] }, base)} scroll={false} className="inline-flex min-h-11 items-center font-semibold text-marca underline underline-offset-4 sm:min-h-9">
          Ver os {lista.length} de {quando}
        </Link>
      )}
    </section>
  );
}
