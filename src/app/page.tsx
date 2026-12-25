import Link from "next/link";
import { buscarAgora } from "@/app/acoes";
import { BotaoEnviar } from "@/components/BotaoEnviar";
import { GradeLotes, lerVer, Vazio } from "@/components/GradeLotes";
import { PainelFiltros } from "@/components/PainelFiltros";
import { ProximosLeiloes } from "@/components/ResumoRadar";
import { ultimasColetas } from "@/lib/coleta";
import { carregarLotes } from "@/lib/dados";
import { aplicarFiltros, lerFiltros, opcoesDosFiltros, ordenar, urlFiltros } from "@/lib/filtros";
import { dataBR } from "@/lib/formato";
import { exigirSessao } from "@/lib/seguranca/sessao";

export default async function Radar({ searchParams }: PageProps<"/">) {
  await exigirSessao();
  const sp = await searchParams;
  const f = lerFiltros(sp);
  const [{ itens: base, cfg }, [ultima]] = await Promise.all([carregarLotes(), ultimasColetas(1)]);
  const itens = ordenar(aplicarFiltros(base, f, cfg), f.ordem);
  const todos = aplicarFiltros(base, { praca: "radar" }, cfg);

  return (
    <div className="space-y-5">
      <section className="flex flex-wrap items-end justify-between gap-x-4 gap-y-2">
        <div>
          <h1 className="titulo">Leilão judicial em São Paulo</h1>
          <p className="text-slate-600">
            {ultima ? <>Atualizado em {dataBR(ultima.inicio, true)}. <Link href="/coletas" className="elo">Ver buscas</Link></> : "Nenhuma busca feita ainda."}
          </p>
        </div>
        <Link href="/importar" className="botao-sec hidden sm:inline-flex">Adicionar carro</Link>
      </section>

      <ProximosLeiloes itens={todos} />

      <PainelFiltros filtros={f} opcoes={opcoesDosFiltros(base, f, cfg)} total={itens.length}>
        {itens.length ? (
          <GradeLotes itens={itens} descontoMinimo={cfg.descontoMinimoPct} ver={lerVer(sp.ver)} url={urlFiltros(f)} />
        ) : (
          <Vazio titulo="Nenhum carro com esses filtros">
            {ultima ? (
              "Tire algum filtro acima para ver mais carros."
            ) : (
              <form action={buscarAgora} className="mt-3 space-y-3">
                <p>Faça a primeira busca. Depois disso ela se repete sozinha.</p>
                <BotaoEnviar carregando="Iniciando…">Buscar agora</BotaoEnviar>
              </form>
            )}
          </Vazio>
        )}
      </PainelFiltros>
    </div>
  );
}
