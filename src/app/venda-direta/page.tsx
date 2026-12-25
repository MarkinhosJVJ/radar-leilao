import type { Metadata } from "next";
import Link from "next/link";
import { buscarVendaDireta } from "@/app/acoes";
import { BotaoEnviar } from "@/components/BotaoEnviar";
import { FavoritoDireta } from "@/components/FavoritoNavegador";
import { GradeLotes, lerVer, Vazio } from "@/components/GradeLotes";
import { PainelFiltros } from "@/components/PainelFiltros";
import { ProximosLeiloes } from "@/components/ResumoRadar";
import { carregarLotes } from "@/lib/dados";
import { ABA_DIRETA, aplicarFiltros, lerFiltros, opcoesDosFiltros, ordenar, urlFiltros } from "@/lib/filtros";
import { GUARI, LOOP } from "@/lib/raiox/canais";
import { chaveDeEnvio, exigirSessao } from "@/lib/seguranca/sessao";

// A busca disparada pelo botão roda depois da resposta.
export const maxDuration = 300;

export const metadata: Metadata = { title: "Venda direta" };

/** Carros de banco e de frota vendidos sem leilão. */
export default async function VendaDireta({ searchParams }: PageProps<"/venda-direta">) {
  await exigirSessao();
  const sp = await searchParams;
  const f = lerFiltros(sp);
  const [{ itens: base, cfg }, chave] = await Promise.all([carregarLotes("direta"), chaveDeEnvio()]);
  const itens = ordenar(aplicarFiltros(base, f, cfg), f.ordem);
  const todos = aplicarFiltros(base, { praca: "radar" }, cfg);

  return (
    <div className="space-y-5">
      <section className="flex flex-wrap items-end justify-between gap-x-4 gap-y-2">
        <div>
          <h1 className="titulo">Venda direta, sem leilão</h1>
          <p className="max-w-2xl text-slate-600">
            Carros de banco e de frota. O preço é uma oferta e pode subir até o prazo acabar. O Radar marca como bom o que fica em até{" "}
            {cfg.diretaLimiteRevendaPct}% da FIPE para revender ou {cfg.diretaLimiteUsoPct}% para usar, já com os custos.{" "}
            <Link href="/config" className="elo">Mudar limites</Link>
          </p>
        </div>
        <form action={buscarVendaDireta}>
          <BotaoEnviar sec carregando="Iniciando…">Buscar agora</BotaoEnviar>
        </form>
      </section>

      <ProximosLeiloes itens={todos} base={ABA_DIRETA} />

      <PainelFiltros filtros={f} opcoes={opcoesDosFiltros(base, f, cfg)} total={itens.length} base={ABA_DIRETA}>
        {itens.length ? (
          <GradeLotes itens={itens} descontoMinimo={cfg.descontoMinimoPct} ver={lerVer(sp.ver)} url={urlFiltros(f, ABA_DIRETA)} />
        ) : (
          <Vazio titulo={base.length ? "Nenhum carro com esses filtros" : "Nenhum carro ainda"}>
            {base.length ? "Tire algum filtro acima para ver mais carros." : "Toque em “Buscar agora” para trazer a vitrine da Guari."}
          </Vazio>
        )}
      </PainelFiltros>

      <section className="cartao space-y-3 p-4 text-slate-700 sm:p-5" aria-labelledby="mais-carros">
        <h2 id="mais-carros" className="font-titulo text-xl font-bold text-asfalto">Trazer mais carros</h2>
        <p>
          Sozinho, o Radar só vê a vitrine da Guari. Os eventos completos pedem o seu login, e a Loop barra a busca automática. Para trazer o resto, use o
          computador:
        </p>
        <ol className="list-decimal space-y-1.5 pl-5">
          <li>Arraste o botão amarelo para a barra de favoritos do navegador (uma vez só).</li>
          <li>
            Abra um evento da{" "}
            <a className="elo" href={`${GUARI.site}/login`} target="_blank" rel="noreferrer">Guari com o seu login</a> ou o{" "}
            <a className="elo" href={`${LOOP.site}/catalogo`} target="_blank" rel="noreferrer">catálogo da Loop</a>.
          </li>
          <li>Desça até o fim da página, para os carros carregarem, e clique no favorito. Repita em cada página.</li>
        </ol>
        <FavoritoDireta chave={chave} />
        <p className="text-sm">Ele lê só os cartões dos carros. Seu login não é lido nem enviado.</p>
      </section>
    </div>
  );
}
