import Link from "next/link";
import { connection } from "next/server";
import { CardLote } from "@/components/CardLote";
import { buscarAgora } from "@/app/acoes";
import { BotaoEnviar } from "@/components/BotaoEnviar";
import { ultimasColetas } from "@/lib/coleta";
import { PainelFiltros } from "@/components/PainelFiltros";
import { carregarLotes } from "@/lib/dados";
import { alternar, aplicarFiltros, lerFiltros, opcoesDosFiltros, ordenar, urlFiltros } from "@/lib/filtros";
import { dataBR } from "@/lib/formato";

export default async function Radar({ searchParams }: PageProps<"/">) {
  await connection();
  const f = lerFiltros(await searchParams);
  const [{ itens: base, cfg }, [ultima]] = await Promise.all([carregarLotes(), ultimasColetas(1)]);
  const itens = ordenar(aplicarFiltros(base, f, cfg), f.ordem);
  const opcoes = opcoesDosFiltros(base, f, cfg);
  // Os números do resumo são do radar inteiro, para não mudarem a cada filtro.
  const todos = aplicarFiltros(base, { praca: "radar" }, cfg);
  const cont = (v: string) => todos.filter((i) => i.raiox.veredito === v).length;
  /** Clicar no cartão liga ou desliga aquele veredito, mantendo os outros filtros. */
  const linkVeredito = (v: string) => urlFiltros(alternar(f, "veredito", v));
  const marcado = (v: string) => !!f.veredito?.includes(v);

  return (
    <div className="space-y-6">
      <section className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Carros em leilão judicial · SP</h1>
          <p className="text-sm text-slate-600">
            O sistema busca sozinho nos leiloeiros e passa cada lote pelo raio-X: edital, processo no e-SAJ, custos, FIPE e
            riscos.
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {ultima ? (
              <>
                Última busca: {dataBR(ultima.inicio, true)} ·{" "}
                <Link href="/coletas" className="underline">ver detalhes</Link>
              </>
            ) : (
              "Nenhuma busca feita ainda."
            )}
          </p>
        </div>
        <form action={buscarAgora} className="flex gap-2">
          <BotaoEnviar carregando="Iniciando…">Buscar agora</BotaoEnviar>
          <Link href="/importar" className="botao-sec">+ Lote manual</Link>
        </form>
      </section>

      <section className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Resumo valor={todos.length} rotulo="Lotes no radar" />
        <Resumo valor={cont("recomendado")} rotulo="Recomendados" cor="text-bom" href={linkVeredito("recomendado")} ativo={marcado("recomendado")} />
        <Resumo valor={cont("atencao")} rotulo="Atenção" cor="text-alerta" href={linkVeredito("atencao")} ativo={marcado("atencao")} />
        <Resumo valor={cont("nao_recomendado")} rotulo="Não recomendados" cor="text-ruim" href={linkVeredito("nao_recomendado")} ativo={marcado("nao_recomendado")} />
      </section>

      <PainelFiltros filtros={f} opcoes={opcoes} total={itens.length}>
      {itens.length ? (
        <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {itens.map((i) => (
            <CardLote key={i.lote.id} item={i} />
          ))}
        </section>
      ) : (
        <section className="cartao p-10 text-center">
          <p className="text-lg font-semibold">Nenhum lote por aqui ainda</p>
          <p className="mx-auto mt-1 max-w-md text-sm text-slate-600">
            {ultima
              ? "Nenhum lote com esses filtros. Limpe os filtros ou aguarde a próxima busca automática."
              : "Clique em “Buscar agora” para o sistema varrer os leiloeiros. Depois disso ele repete a busca sozinho."}
          </p>
          <form action={buscarAgora} className="mt-4">
            <BotaoEnviar carregando="Iniciando…">Buscar agora</BotaoEnviar>
          </form>
        </section>
      )}
      </PainelFiltros>
    </div>
  );
}

function Resumo({ valor, rotulo, cor, href, ativo }: { valor: number; rotulo: string; cor?: string; href?: string; ativo?: boolean }) {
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
