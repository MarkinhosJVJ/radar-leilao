import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { buscarBancoEFrota } from "@/app/acoes";
import { BotaoEnviar } from "@/components/BotaoEnviar";
import { CardLote } from "@/components/CardLote";
import { PainelFiltros } from "@/components/PainelFiltros";
import { ProximosLeiloes, Resumo } from "@/components/ResumoRadar";
import { carregarLotes } from "@/lib/dados";
import { ABA_EXTRA, alternar, aplicarFiltros, lerFiltros, opcoesDosFiltros, ordenar, urlFiltros } from "@/lib/filtros";

// A busca disparada pelo botão roda depois da resposta.
export const maxDuration = 300;

export const metadata: Metadata = { title: "Banco e frota · Radar 2ª Praça" };

/** Leilões que não são judiciais: carros retomados por banco e frota de empresa. */
export default async function BancoEFrota({ searchParams }: PageProps<"/banco-e-frota">) {
  await connection();
  const f = lerFiltros(await searchParams);
  const { itens: base, cfg } = await carregarLotes("extrajudicial");
  const itens = ordenar(aplicarFiltros(base, f, cfg), f.ordem);
  const todos = aplicarFiltros(base, { praca: "radar" }, cfg);
  const cont = (v: string) => todos.filter((i) => i.raiox.veredito === v).length;
  const link = (v: string) => urlFiltros(alternar(f, "veredito", v), ABA_EXTRA);
  const marcado = (v: string) => !!f.veredito?.includes(v);

  return (
    <div className="space-y-6">
      <section>
        <h1 className="text-2xl font-bold tracking-tight">Carros de banco e de frota</h1>
        <p className="text-sm text-slate-600">
          Leilões que não são judiciais. O custo total já soma comissão, taxas, remoção, transferência e uma reserva para reparos.
        </p>
        <form action={buscarBancoEFrota} className="mt-3">
          <BotaoEnviar carregando="Iniciando…">Buscar agora</BotaoEnviar>
        </form>
        <p className="mt-3 rounded-lg bg-amber-50 p-3 text-sm text-amber-900">
          <strong>O preço ainda vai subir.</strong> A nota usa o lance de agora. Compare com o “seu lance máximo” de cada carro:
          até {cfg.extraLimiteRevendaPct}% da FIPE para revender e {cfg.extraLimiteUsoPct}% para uso próprio, já com os custos.{" "}
          <Link href="/config" className="underline">Mudar limites</Link>
        </p>
      </section>

      <section className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Resumo valor={todos.length} rotulo="Carros abertos" />
        <Resumo valor={cont("recomendado")} rotulo="Recomendados" cor="text-bom" href={link("recomendado")} ativo={marcado("recomendado")} />
        <Resumo valor={cont("atencao")} rotulo="Atenção" cor="text-alerta" href={link("atencao")} ativo={marcado("atencao")} />
        <Resumo valor={cont("nao_recomendado")} rotulo="Não recomendados" cor="text-ruim" href={link("nao_recomendado")} ativo={marcado("nao_recomendado")} />
      </section>

      <ProximosLeiloes itens={todos} base={ABA_EXTRA} />

      <PainelFiltros filtros={f} opcoes={opcoesDosFiltros(base, f, cfg)} total={itens.length} base={ABA_EXTRA}>
        {itens.length ? (
          <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {itens.map((i) => (
              <CardLote key={i.lote.id} item={i} />
            ))}
          </section>
        ) : (
          <section className="cartao p-10 text-center">
            <p className="text-lg font-semibold">Nenhum carro por aqui</p>
            <p className="mx-auto mt-1 max-w-md text-sm text-slate-600">
              {base.length ? "Nenhum carro com esses filtros. Limpe os filtros para ver todos." : "A busca automática ainda não trouxe carros de banco ou frota."}
            </p>
          </section>
        )}
      </PainelFiltros>
    </div>
  );
}
