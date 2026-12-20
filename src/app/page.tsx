import Link from "next/link";
import { connection } from "next/server";
import { CardLote } from "@/components/CardLote";
import { buscarAgora } from "@/app/acoes";
import { BotaoEnviar } from "@/components/BotaoEnviar";
import { ultimasColetas } from "@/lib/coleta";
import { listarLotes, type Filtros } from "@/lib/dados";
import { dataBR } from "@/lib/formato";

export default async function Radar({ searchParams }: PageProps<"/">) {
  await connection();
  const sp = await searchParams;
  const f: Filtros = Object.fromEntries(
    Object.entries(sp).map(([k, v]) => [k, Array.isArray(v) ? v[0] : v]).filter(([, v]) => v),
  );
  if (!("praca" in sp)) f.praca = "radar";
  const itens = await listarLotes(f);
  const todos = Object.keys(sp).length ? await listarLotes({ praca: "radar" }) : itens;
  const [ultima] = await ultimasColetas(1);
  const cont = (v: string) => todos.filter((i) => i.raiox.veredito === v).length;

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
        <Resumo valor={todos.length} rotulo="Lotes abertos" />
        <Resumo valor={cont("recomendado")} rotulo="Recomendados" cor="text-bom" href="/?veredito=recomendado" />
        <Resumo valor={cont("atencao")} rotulo="Atenção" cor="text-alerta" href="/?veredito=atencao" />
        <Resumo valor={cont("nao_recomendado")} rotulo="Não recomendados" cor="text-ruim" href="/?veredito=nao_recomendado" />
      </section>

      <form className="cartao grid grid-cols-2 gap-3 p-4 md:grid-cols-6" method="get">
        <div className="col-span-2">
          <label className="rotulo" htmlFor="q">Modelo, cidade ou processo</label>
          <input id="q" name="q" defaultValue={f.q} placeholder="Ex.: Corolla, Campinas" className="campo" />
        </div>
        <div>
          <label className="rotulo" htmlFor="precoMax">Custo total até (R$)</label>
          <input id="precoMax" name="precoMax" defaultValue={f.precoMax} inputMode="numeric" placeholder="60000" className="campo" />
        </div>
        <div>
          <label className="rotulo" htmlFor="veredito">Veredito</label>
          <select id="veredito" name="veredito" defaultValue={f.veredito ?? ""} className="campo">
            <option value="">Todos</option>
            <option value="recomendado">Recomendado</option>
            <option value="atencao">Atenção</option>
            <option value="nao_recomendado">Não recomendado</option>
          </select>
        </div>
        <div>
          <label className="rotulo" htmlFor="praca">Praça</label>
          <select id="praca" name="praca" defaultValue={f.praca ?? "radar"} className="campo">
            <option value="radar">Radar: 2ª praça, única, 1ª com bom desconto ou sem FIPE</option>
            <option value="abertos">Todos em aberto</option>
            <option value="2a">Só 2ª praça</option>
            <option value="todos">Todos (inclui encerrados)</option>
          </select>
        </div>
        <div>
          <label className="rotulo" htmlFor="ordem">Ordenar por</label>
          <select id="ordem" name="ordem" defaultValue={f.ordem ?? "nota"} className="campo">
            <option value="nota">Melhor nota</option>
            <option value="desconto">Maior desconto FIPE</option>
            <option value="lucro">Maior lucro na revenda</option>
            <option value="preco">Menor custo</option>
            <option value="data">Encerra antes</option>
          </select>
        </div>
        <div className="col-span-2 flex flex-wrap items-center gap-4 md:col-span-6">
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" name="parcelavel" value="1" defaultChecked={!!f.parcelavel} /> Aceita parcelar (art. 895)
          </label>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" name="favoritos" value="1" defaultChecked={!!f.favoritos} /> Só favoritos
          </label>
          <div className="ml-auto flex gap-2">
            <Link href="/" className="botao-sec">Limpar</Link>
            <button className="botao">Filtrar</button>
          </div>
        </div>
      </form>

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
    </div>
  );
}

function Resumo({ valor, rotulo, cor, href }: { valor: number; rotulo: string; cor?: string; href?: string }) {
  const c = (
    <div className="cartao px-4 py-3">
      <div className={`text-2xl font-bold ${cor ?? ""}`}>{valor}</div>
      <div className="text-xs text-slate-500">{rotulo}</div>
    </div>
  );
  return href ? <Link href={href}>{c}</Link> : c;
}
