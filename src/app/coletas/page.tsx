import { connection } from "next/server";
import { buscarAgora } from "@/app/acoes";
import { AtualizaSozinho } from "@/components/AtualizaSozinho";
import { BotaoEnviar } from "@/components/BotaoEnviar";
import { contarLotesPorFonte, ultimasColetas, varreduraEmAndamento } from "@/lib/coleta";
import { FavoritoVip } from "@/components/FavoritoVip";
import { CONECTORES } from "@/lib/fontes/coleta";
import { VIP } from "@/lib/fontes/vip";
import { dataBR } from "@/lib/formato";

const STATUS = {
  rodando: { txt: "Buscando…", cor: "bg-sky-100 text-sky-800" },
  ok: { txt: "OK", cor: "bg-emerald-100 text-emerald-800" },
  parcial: { txt: "Parcial", cor: "bg-amber-100 text-amber-800" },
  erro: { txt: "Erro", cor: "bg-rose-100 text-rose-800" },
} as const;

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

export default async function Coletas({ searchParams }: PageProps<"/coletas">) {
  await connection();
  const sp = await searchParams;
  const historico = await ultimasColetas(60);
  const porFonte = await contarLotesPorFonte();
  const rodando = varreduraEmAndamento() || historico.some((c) => c.status === "rodando");
  const intervalo = Number(process.env.COLETA_INTERVALO_HORAS) || 6;

  return (
    <div className="space-y-6">
      <AtualizaSozinho ativo={rodando || !!sp.iniciada} />
      <section className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Busca automática</h1>
          <p className="text-sm text-slate-600">
            O sistema visita os leiloeiros a cada {intervalo}h, grava os carros judiciais, de banco e de frota, consulta o processo no e-SAJ
            e procura a FIPE. Você só consulta o radar.
          </p>
        </div>
        <form action={buscarAgora}>
          <BotaoEnviar carregando="Iniciando…">{rodando ? "Buscando…" : "Buscar agora"}</BotaoEnviar>
        </form>
      </section>

      <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {CONECTORES.map((c) => {
          const u = historico.find((h) => h.fonte === c.slug);
          const st = u ? STATUS[u.status as keyof typeof STATUS] ?? STATUS.erro : null;
          return (
            <div key={c.slug} className="cartao space-y-2 p-4">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-semibold">{c.nome}</h2>
                {st && <span className={`rounded px-1.5 py-0.5 text-[11px] font-bold ${st.cor}`}>{st.txt}</span>}
              </div>
              <p className="text-2xl font-bold">{porFonte[c.slug] ?? 0}</p>
              <p className="text-xs text-slate-500">lotes abertos no radar</p>
              <p className="text-xs text-slate-600">
                {u ? `Última busca ${dataBR(u.inicio, true)} · ${u.novos} novos` : "Ainda não buscado"}
              </p>
            </div>
          );
        })}
      </section>

      <section className="cartao overflow-x-auto p-4">
        <h2 className="mb-3 font-semibold">Histórico</h2>
        {historico.length ? (
          <table className="w-full text-left text-sm">
            <thead className="text-xs uppercase text-slate-500">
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
                  <tr key={h.id} className="border-t border-slate-100 align-top">
                    <td className="py-1.5 pr-3 whitespace-nowrap">{dataBR(h.inicio, true)}</td>
                    <td className="pr-3">{CONECTORES.find((c) => c.slug === h.fonte)?.nome ?? (h.fonte === VIP.slug ? VIP.nome : h.fonte)}</td>
                    <td className="pr-3">
                      <span className={`rounded px-1.5 py-0.5 text-[11px] font-bold ${st.cor}`}>{st.txt}</span>
                    </td>
                    <td className="pr-3 text-right">{h.encontrados}</td>
                    <td className="pr-3 text-right">{h.novos}</td>
                    <td className="pr-3 text-right">{h.atualizados}</td>
                    <td className="max-w-md text-xs text-slate-600">
                      {h.status === "parcial" && !h.erros.length && "Muitos lotes: o resto entra na próxima busca. "}
                      {h.erros.slice(0, 3).join(" · ")}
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

      <section className="cartao space-y-2 p-4 text-sm text-slate-600">
        <h2 className="font-semibold text-slate-900">Leilão VIP (pelo seu navegador)</h2>
        <p>
          O Leilão VIP barra a busca automática. Para trazer os carros de lá: arraste o botão abaixo para a barra de
          favoritos (uma vez só). Depois, abra a{" "}
          <a className="underline" href={BUSCA_VIP} target="_blank" rel="noreferrer">
            busca de carros judiciais de SP no Leilão VIP
          </a>{" "}
          e clique no favorito. Ele lê os lotes da página e manda para o radar, que grava, busca a FIPE e o processo.
          Vale repetir uma vez por semana.
        </p>
        <FavoritoVip />
      </section>

      <section className="cartao space-y-1 p-4 text-sm text-slate-600">
        <h2 className="font-semibold text-slate-900">Sites que bloqueiam busca automática</h2>
        <p>
          {BLOQUEADOS.join(", ")}. Os lotes desses leiloeiros que aparecem nos editais do TJSP (Publicjud) entram assim
          mesmo; para os demais, cole o link em “Adicionar lote”.
        </p>
      </section>
    </div>
  );
}
