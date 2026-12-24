import Link from "next/link";
import { diaSP, horaSP, proximoLeilao, rotuloDia, somarDias, urlFiltros, type LoteComRaioX } from "@/lib/filtros";

export function Resumo({ valor, rotulo, cor, href, ativo }: { valor: number; rotulo: string; cor?: string; href?: string; ativo?: boolean }) {
  const c = (
    <div className={`cartao px-4 py-3 transition ${href ? "hover:border-slate-400" : ""} ${ativo ? "border-marca ring-2 ring-marca/30" : ""}`}>
      <div className={`text-2xl font-bold ${cor ?? ""}`}>{valor}</div>
      <div className="text-xs text-slate-500">
        {rotulo}
        {href && <span className="ml-1 text-slate-400">{ativo ? "· filtrando" : "· clique para filtrar"}</span>}
      </div>
    </div>
  );
  return href ? (
    <Link href={href} scroll={false} aria-pressed={ativo}>
      {c}
    </Link>
  ) : (
    c
  );
}

const COR_VEREDITO = { recomendado: "bg-bom", atencao: "bg-alerta", nao_recomendado: "bg-ruim" } as const;

/** Os leilões de hoje (ou, se não houver, do próximo dia que tiver), com horário. */
export function ProximosLeiloes({ itens, base = "/" }: { itens: LoteComRaioX[]; base?: string }) {
  const agora = new Date();
  const hoje = diaSP(agora);
  const comData = itens
    .map((i) => ({ i, d: proximoLeilao(i) }))
    .filter((x): x is { i: LoteComRaioX; d: Date } => !!x.d && x.d.getTime() >= agora.getTime() - 6 * 3_600_000)
    .sort((a, b) => a.d.getTime() - b.d.getTime());
  const deHoje = comData.filter((x) => diaSP(x.d) === hoje);
  const proximoDia = deHoje.length ? hoje : comData[0] ? diaSP(comData[0].d) : null;
  const lista = proximoDia ? comData.filter((x) => diaSP(x.d) === proximoDia) : [];
  const semana = comData.filter((x) => diaSP(x.d) <= somarDias(hoje, 6)).length;
  const qual = proximoDia ? rotuloDia(proximoDia, hoje) : null;

  return (
    <section className="cartao p-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="font-semibold">
          {deHoje.length
            ? `Hoje tem ${deHoje.length} ${deHoje.length === 1 ? "leilão" : "leilões"} no radar`
            : "Nenhum leilão do radar hoje"}
        </h2>
        <p className="text-xs text-slate-500">
          {semana} nos próximos 7 dias
          {proximoDia && (
            <>
              {" · "}
              <Link href={urlFiltros({ dia: [proximoDia] }, base)} scroll={false} className="underline">
                ver só {qual === "Hoje" || qual === "Amanhã" ? qual.toLowerCase() : `dia ${proximoDia.slice(8, 10)}/${proximoDia.slice(5, 7)}`}
              </Link>
            </>
          )}
        </p>
      </div>
      {!deHoje.length && proximoDia && (
        <p className="mt-1 text-sm text-slate-600">
          O próximo é {qual === "Amanhã" ? "amanhã" : qual}:
        </p>
      )}
      {lista.length > 0 && (
        <ul className="mt-2 divide-y divide-slate-100">
          {lista.slice(0, 8).map(({ i, d }) => (
            <li key={i.lote.id}>
              <Link href={`/lote/${i.lote.id}`} className="flex items-center gap-3 py-1.5 text-sm hover:text-marca-2">
                <span className="w-12 shrink-0 font-semibold tabular-nums">{horaSP(d)}</span>
                <span className={`size-2 shrink-0 rounded-full ${COR_VEREDITO[i.raiox.veredito]}`} aria-hidden />
                <span className="truncate">{i.lote.titulo}</span>
                <span className="ml-auto hidden shrink-0 text-xs text-slate-500 sm:inline">
                  {i.lote.tipo === "extrajudicial" ? (i.lote.origem === "banco" ? "Banco" : "Frota") : i.raiox.valores.praca === "1a" ? "1ª praça" : "2ª praça"} · {i.lote.cidade ?? "—"} · {i.leiloeiro ?? "—"}
                </span>
              </Link>
            </li>
          ))}
          {lista.length > 8 && (
            <li className="py-1.5 text-xs text-slate-500">e mais {lista.length - 8}. Use o dia na agenda abaixo para ver todos.</li>
          )}
        </ul>
      )}
    </section>
  );
}
