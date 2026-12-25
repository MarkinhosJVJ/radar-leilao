import type { Metadata } from "next";
import Link from "next/link";
import { buscarBancoEFrota } from "@/app/acoes";
import { BotaoEnviar } from "@/components/BotaoEnviar";
import { GradeLotes, lerVer, Vazio } from "@/components/GradeLotes";
import { PainelFiltros } from "@/components/PainelFiltros";
import { ProximosLeiloes } from "@/components/ResumoRadar";
import { carregarLotes } from "@/lib/dados";
import { ABA_EXTRA, aplicarFiltros, lerFiltros, opcoesDosFiltros, ordenar, urlFiltros } from "@/lib/filtros";
import { exigirSessao } from "@/lib/seguranca/sessao";

// A busca disparada pelo botão roda depois da resposta.
export const maxDuration = 300;

export const metadata: Metadata = { title: "Banco e frota" };

/** Leilões que não são judiciais: carros retomados por banco e frota de empresa. */
export default async function BancoEFrota({ searchParams }: PageProps<"/banco-e-frota">) {
  await exigirSessao();
  const sp = await searchParams;
  const f = lerFiltros(sp);
  const { itens: base, cfg } = await carregarLotes("extrajudicial");
  const itens = ordenar(aplicarFiltros(base, f, cfg), f.ordem);
  const todos = aplicarFiltros(base, { praca: "radar" }, cfg);

  return (
    <div className="space-y-5">
      <section className="flex flex-wrap items-end justify-between gap-x-4 gap-y-2">
        <div>
          <h1 className="titulo">Carros de banco e de frota</h1>
          <p className="max-w-2xl text-slate-600">
            O preço ainda vai subir: compare com o seu lance máximo em cada carro. Só compensam até {cfg.extraLimiteRevendaPct}% da FIPE para revender ou {cfg.extraLimiteUsoPct}% para usar, já com
            comissão, taxas, remoção, transferência e reserva para reparos. <Link href="/config" className="elo">Mudar limites</Link>
          </p>
        </div>
        <form action={buscarBancoEFrota}>
          <BotaoEnviar sec carregando="Iniciando…">Buscar agora</BotaoEnviar>
        </form>
      </section>

      <ProximosLeiloes itens={todos} base={ABA_EXTRA} />

      <PainelFiltros filtros={f} opcoes={opcoesDosFiltros(base, f, cfg)} total={itens.length} base={ABA_EXTRA}>
        {itens.length ? (
          <GradeLotes itens={itens} descontoMinimo={cfg.descontoMinimoPct} ver={lerVer(sp.ver)} url={urlFiltros(f, ABA_EXTRA)} />
        ) : (
          <Vazio titulo={base.length ? "Nenhum carro com esses filtros" : "Nenhum carro ainda"}>
            {base.length ? "Tire algum filtro acima para ver mais carros." : "A busca automática ainda não trouxe carros de banco ou frota."}
          </Vazio>
        )}
      </PainelFiltros>
    </div>
  );
}
