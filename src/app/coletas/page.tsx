import type { Metadata } from "next";
import Link from "next/link";
import { chaveDeEnvio, exigirSessao } from "@/lib/seguranca/sessao";
import { buscarAgora, colarSodre } from "@/app/acoes";
import { AtualizaSozinho } from "@/components/AtualizaSozinho";
import { BotaoEnviar } from "@/components/BotaoEnviar";
import { contarLotesPorFonte, ultimaPorFonte, ultimasColetas, varreduraEmAndamento } from "@/lib/coleta";
import { FavoritoSodre, FavoritoVip } from "@/components/FavoritoNavegador";
import { CONECTORES } from "@/lib/fontes/coleta";
import { canalDe } from "@/lib/raiox/canais";
import { VIP } from "@/lib/fontes/vip";
import { dataBR } from "@/lib/formato";

export const maxDuration = 300;

const STATUS = {
  rodando: { txt: "Buscando…", cor: "bg-marca/10 text-marca" },
  ok: { txt: "Certo", cor: "bg-bom-claro text-bom" },
  parcial: { txt: "Parcial", cor: "bg-alerta-claro text-alerta" },
  erro: { txt: "Erro", cor: "bg-ruim-claro text-ruim" },
} as const;

/** Listas da Sodré que o favorito lê: judiciais (carros) e banco/frota sem sinistro. */
const LISTAS_SODRE = [
  { rotulo: "Judiciais", url: "https://www.sodresantoro.com.br/judiciais/lotes?lot_category=carros" },
  { rotulo: "Banco e frota: carros", url: "https://www.sodresantoro.com.br/veiculos/lotes?lot_category=carros&lot_sinister=sem+sinistro&sort=auction_date_init_asc" },
  { rotulo: "Banco e frota: utilitários leves", url: "https://www.sodresantoro.com.br/veiculos/lotes?lot_category=utilitarios+leves&lot_sinister=sem+sinistro&sort=auction_date_init_asc" },
  { rotulo: "Banco e frota: vans leves", url: "https://www.sodresantoro.com.br/veiculos/lotes?lot_category=van+leve&lot_sinister=sem+sinistro&sort=auction_date_init_asc" },
];

const BUSCA_VIP =
  "https://www.leilaovip.com.br/pesquisa/index?Filtro.CategoriaEvento=2&Filtro.CategoriaId=3170e50e-7ad7-46ce-989a-b1880160be94&Filtro.SubCategoriasId=12b5df1f-8346-4127-8e9c-b1880161b5e6&Filtro.LocalEstadoId=SP";

/** Sites que bloqueiam acesso automático: só dá para importar o lote pelo link ou texto. */
const BLOQUEADOS = [
  "Lance Leilões",
  "Ápice",
  "WSP",
  "Tribuna Leilões",
  "3 Torres",
  "Amaral",
  "Milan",
  "Tabaleiloes",
  "Legis Leilões",
  "GPAI",
];

export const metadata: Metadata = { title: "Buscas" };

export default async function Coletas({ searchParams }: PageProps<"/coletas">) {
  await exigirSessao();
  const sp = await searchParams;
  const sodre = typeof sp.sodre === "string" ? sp.sodre : undefined;
  const [historico, porFonte, ultimas] = await Promise.all([ultimasColetas(40), contarLotesPorFonte(), ultimaPorFonte()]);
  const rodando = varreduraEmAndamento() || historico.some((c) => c.status === "rodando");
  const intervalo = Number(process.env.COLETA_INTERVALO_HORAS) || 6;

  return (
    <div className="space-y-6">
      <AtualizaSozinho ativo={rodando || !!sp.iniciada} />
      <section className="flex flex-wrap items-end justify-between gap-x-4 gap-y-3">
        <div>
          <h1 className="titulo">Buscas</h1>
          <p className="max-w-2xl text-slate-600">
            O Radar visita os leiloeiros a cada {intervalo} horas, consulta os processos e procura a FIPE sozinho.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <form action={buscarAgora}>
            <BotaoEnviar carregando="Iniciando…">{rodando ? "Buscando…" : "Buscar agora"}</BotaoEnviar>
          </form>
          <Link href="/importar" className="botao-sec">Adicionar carro</Link>
        </div>
      </section>

      <section className="cartao min-w-0 p-4" aria-labelledby="fontes">
        <h2 id="fontes" className="font-titulo text-xl font-bold">Carros abertos por fonte</h2>
        <ul className="mt-2 grid grid-cols-1 gap-x-8 sm:grid-cols-2">
          {CONECTORES.map((c) => {
            const u = ultimas.find((h) => h.fonte === c.slug);
            const st = u ? STATUS[u.status as keyof typeof STATUS] ?? STATUS.erro : null;
            return (
              <li key={c.slug} className="flex items-center gap-3 border-t border-slate-200 py-2.5">
                <span className="w-10 text-right font-titulo text-2xl font-bold">{porFonte[c.slug] ?? 0}</span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-semibold">{c.nome}</span>
                  <span className="block text-sm text-slate-600">{u ? `${dataBR(u.inicio, true)}, ${u.novos} novos` : "Ainda não buscado"}</span>
                </span>
                {st && <span className={`rounded-sm px-2 py-0.5 text-sm font-semibold ${st.cor}`}>{st.txt}</span>}
              </li>
            );
          })}
        </ul>
      </section>

      <section className="cartao overflow-x-auto p-4">
        <h2 className="mb-2 font-titulo text-xl font-bold">Histórico</h2>
        {historico.length ? (
          <table className="w-full text-left text-sm">
            <thead className="text-slate-600">
              <tr>
                <th className="py-1 pr-3">Quando</th>
                <th className="pr-3">Fonte</th>
                <th className="pr-3">Situação</th>
                <th className="pr-3 text-right">Carros</th>
                <th className="pr-3 text-right">Novos</th>
                <th className="pr-3 text-right">Atualizados</th>
                <th>Observações</th>
              </tr>
            </thead>
            <tbody>
              {historico.map((h) => {
                const st = STATUS[h.status as keyof typeof STATUS] ?? STATUS.erro;
                return (
                  <tr key={h.id} className="border-t border-slate-200 align-top">
                    <td className="py-1.5 pr-3 whitespace-nowrap">{dataBR(h.inicio, true)}</td>
                    <td className="pr-3">{CONECTORES.find((c) => c.slug === h.fonte)?.nome ?? (h.fonte === VIP.slug ? VIP.nome : (canalDe(h.fonte)?.nome ?? h.fonte))}</td>
                    <td className="pr-3">
                      <span className={`rounded-sm px-2 py-0.5 font-semibold ${st.cor}`}>{st.txt}</span>
                    </td>
                    <td className="pr-3 text-right">{h.encontrados}</td>
                    <td className="pr-3 text-right">{h.novos}</td>
                    <td className="pr-3 text-right">{h.atualizados}</td>
                    <td className="min-w-56 max-w-md text-slate-600">
                      {h.status === "parcial" && !h.erros.length && "Muitos lotes: o resto entra na próxima busca. "}
                      {h.erros.slice(0, 3).join("; ")}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        ) : (
          <p className="text-sm text-slate-600">Nenhuma busca ainda. Clique em “Buscar agora”.</p>
        )}
      </section>

      <section id="sodre" className="cartao space-y-2 p-4 text-slate-700">
        <h2 className="font-titulo text-xl font-bold text-asfalto">Sodré Santoro (pelo seu navegador)</h2>
        <p>
          A Sodré passou a barrar a busca automática. Para trazer os carros de lá: arraste o botão abaixo para a barra
          de favoritos (uma vez só). Depois abra cada lista abaixo no seu navegador e clique no favorito. Ele lê os
          carros que aparecem na tela e manda para o Radar, que abre a página de cada lote, busca a FIPE e o processo.
          Vale repetir a cada um ou dois dias.
        </p>
        <ul className="list-disc space-y-1 pl-5">
          {LISTAS_SODRE.map((l) => (
            <li key={l.url}>
              <a className="elo" href={l.url} target="_blank" rel="noreferrer">
                {l.rotulo}
              </a>
            </li>
          ))}
        </ul>
        <FavoritoSodre chave={await chaveDeEnvio()} />
        {sodre === "recebido" && <p className="font-semibold text-bom">Recebido. Os carros aparecem no Radar em alguns minutos.</p>}
        {(sodre === "invalido" || sodre === "vazio") && <p className="font-semibold text-ruim">Não achei lotes da Sodré no que foi colado.</p>}
        <details>
          <summary className="cursor-pointer font-semibold">Se o favorito disser que copiou os lotes</summary>
          <form action={colarSodre} className="mt-2 space-y-2">
            <label className="rotulo" htmlFor="cartoes">Cole aqui</label>
            <textarea id="cartoes" name="cartoes" rows={4} className="campo w-full" />
            <BotaoEnviar>Enviar ao Radar</BotaoEnviar>
          </form>
        </details>
      </section>

      <section className="cartao space-y-2 p-4 text-slate-700">
        <h2 className="font-titulo text-xl font-bold text-asfalto">Leilão VIP (pelo seu navegador)</h2>
        <p>
          O Leilão VIP barra a busca automática. Para trazer os carros de lá: arraste o botão abaixo para a barra de
          favoritos (uma vez só). Depois, abra a{" "}
          <a className="elo" href={BUSCA_VIP} target="_blank" rel="noreferrer">
            busca de carros judiciais de SP no Leilão VIP
          </a>{" "}
          e clique no favorito. Ele lê os lotes da página e manda para o radar, que grava, busca a FIPE e o processo.
          Vale repetir uma vez por semana.
        </p>
        <FavoritoVip chave={await chaveDeEnvio()} />
      </section>

      <section className="cartao space-y-1 p-4 text-slate-700">
        <h2 className="font-titulo text-xl font-bold text-asfalto">Sites que bloqueiam busca automática</h2>
        <p>
          {BLOQUEADOS.join(", ")}. Os lotes desses leiloeiros que aparecem nos editais do TJSP (Publicjud) entram assim
          mesmo; para os demais, cole o link em “Adicionar carro”.
        </p>
      </section>
    </div>
  );
}
