import type { Metadata } from "next";
import { motivosPrincipais } from "@/components/CardLote";
import { BotaoExcluir } from "@/components/BotaoExcluir";
import { Galeria } from "@/components/Galeria";
import { Icone } from "@/components/Icone";
import { Regua } from "@/components/Regua";
import { fotosDoCarro, tituloLimpo } from "@/lib/titulo";
import Link from "next/link";
import { notFound } from "next/navigation";
import { exigirSessao, sessaoAtual } from "@/lib/seguranca/sessao";
import { apagarLote, atualizarProcessoDoLote, salvarDadosLote, salvarPrecoFinal } from "@/app/acoes";
import { BotaoEnviar } from "@/components/BotaoEnviar";
import { BotaoFavorito } from "@/components/BotaoFavorito";
import { Checklist } from "@/components/Checklist";
import { FipePicker } from "@/components/FipePicker";
import { LanceCerto } from "@/components/LanceCerto";
import { COR_NIVEL, ROTULO_NIVEL, TEXTO_NIVEL, Veredito } from "@/components/Veredito";
import { obterLote } from "@/lib/dados";
import { ABA_DIRETA, ABA_EXTRA } from "@/lib/filtros-url";
import { brl, dataBR, paraInputData, pct } from "@/lib/formato";
import { calcularValores, dataDoPreco } from "@/lib/raiox";
import { linkGoogleAgenda, linkWhatsApp } from "@/lib/agenda";
import { getDb } from "@/lib/db";
import { historicoDeLances } from "@/lib/lances";
import { compromissoDoLote, textoDoLote } from "@/lib/resumo-lote";
import { canalDe, foraDoJudicial } from "@/lib/raiox/canais";
import { CHECKLIST, CHECKLIST_DIRETA, CHECKLIST_EXTRA } from "@/lib/raiox/conferencia";

const PRACA = { "1a": "Data da 1ª praça", "2a": "Data da 2ª praça", unica: "Data do leilão", encerrado: "Encerrou em", indefinida: "Data do leilão" } as const;

export async function generateMetadata({ params }: PageProps<"/lote/[id]">): Promise<Metadata> {
  const id = Number((await params).id);
  if (!Number.isInteger(id) || !(await sessaoAtual())) return {};
  const r = await obterLote(id);
  return r ? { title: tituloLimpo(r.lote) } : {};
}

export default async function PaginaLote({ params }: PageProps<"/lote/[id]">) {
  await exigirSessao();
  const id = Number((await params).id);
  if (!Number.isInteger(id)) notFound();
  const r = await obterLote(id);
  if (!r) notFound();
  const { lote, processo, raiox, cfg, conferencia, leiloeiro, auto } = r;
  const motivos = motivosPrincipais(raiox.riscos, 5);
  const principal = raiox.riscos.find((x) => x.nivel === "critico");
  const v = raiox.valores;
  const aj = lote.ajustes ?? {};
  const encerra = dataDoPreco(lote, v);
  const direta = lote.tipo === "direta";
  const extra = foraDoJudicial(lote.tipo);
  const canal = direta ? canalDe(lote.fonte) : undefined;
  const nome = tituloLimpo(lote);
  const compromisso = compromissoDoLote(lote, raiox);
  const historico = await historicoDeLances(await getDb(), lote);
  // O preço de agora, sem trocar pelo lance que você está simulando.
  const precoAgora = aj.lancePretendido ? calcularValores({ ...lote, ajustes: { ...aj, lancePretendido: undefined } }, cfg).lanceBase : v.lanceBase;

  return (
    <div className="space-y-6">
      <Link href={direta ? ABA_DIRETA : extra ? ABA_EXTRA : "/"} className="inline-flex min-h-11 items-center gap-1 font-semibold text-marca">
        <Icone nome="voltar" /> {direta ? "Venda direta" : extra ? "Banco e frota" : "Judicial"}
      </Link>

      <section className="cartao grid overflow-hidden md:grid-cols-[1.1fr_1fr]">
        <Galeria fotos={fotosDoCarro(lote.fotos).map((f) => f.url)} titulo={nome} />
        <div className="flex flex-col gap-4 p-4 sm:p-5">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h1 className="titulo">{nome}</h1>
              <p className="mt-1 text-slate-600">
                {lote.cidade ?? "Cidade não informada"}{lote.uf && lote.uf !== "?" ? `, ${lote.uf}` : ""}. {extra && lote.comitente ? `Vendido por ${lote.comitente}, com ${leiloeiro?.nome ?? "leiloeiro não informado"}` : (leiloeiro?.nome ?? "Leiloeiro não informado")}.
              </p>
            </div>
            <BotaoFavorito id={lote.id} favorito={lote.favorito} titulo={nome} className="relative -mr-2 -mt-1" />
          </div>
          <Veredito
            v={raiox.veredito}
            conferido={conferencia?.conferidoPorHumano}
            sub={principal ? (principal.curto ? `${principal.titulo}: ${principal.curto}` : principal.titulo) : undefined}
          />
          <Regua grande custo={v.custoTotal} fipe={lote.fipeValor} desconto={v.descontoFipePct} minimo={cfg.descontoMinimoPct} />
          <dl className="grid grid-cols-2 gap-4 border-y border-slate-200 py-3">
            <Dado k={v.origemLance.charAt(0).toUpperCase() + v.origemLance.slice(1)} v={brl(v.lanceBase)} />
            <Dado k={direta ? (v.praca === "encerrado" ? "Encerrou em" : "Encerra em") : extra ? "Leilão" : PRACA[v.praca]} v={dataBR(encerra, true)} />
          </dl>
          {motivos.length ? (
            <ul className="space-y-1" aria-label="Por quê">
              {motivos.map((x) => (
                <li key={x.id + x.fonte}>
                  <span className={`font-semibold ${TEXTO_NIVEL[x.nivel]}`}>{x.titulo}</span>
                  {x.curto && <span className="text-slate-600">: {x.curto}</span>}
                </li>
              ))}
            </ul>
          ) : (
            <p>{raiox.resumo}</p>
          )}
          <div className="mt-auto flex flex-wrap gap-2">
            {lote.url && <a href={lote.url} target="_blank" rel="noopener noreferrer" className="botao">{canal ? `Ver na ${canal.nome}` : "Ver no leiloeiro"}</a>}
            {canal && <a href={canal.cadastro} target="_blank" rel="noopener noreferrer" className="botao-sec">Fazer cadastro</a>}
            {lote.editalUrl && <a href={lote.editalUrl} target="_blank" rel="noopener noreferrer" className="botao-sec">Edital</a>}
            {processo?.urlEsaj && <a href={processo.urlEsaj} target="_blank" rel="noopener noreferrer" className="botao-sec">Processo</a>}
          </div>
          <div className="flex flex-wrap gap-x-5">
            {compromisso && <a href={linkGoogleAgenda(compromisso)} target="_blank" rel="noopener noreferrer" className="elo inline-flex min-h-11 items-center">Pôr na Google Agenda</a>}
            {compromisso && <a href={`/lote/${lote.id}/agenda`} className="elo inline-flex min-h-11 items-center">Agenda do iPhone</a>}
            <a href={linkWhatsApp(textoDoLote(lote, raiox))} target="_blank" rel="noopener noreferrer" className="elo inline-flex min-h-11 items-center">Mandar no WhatsApp</a>
          </div>
        </div>
      </section>

      {/* No celular a conta do lance vem logo depois do resumo; no computador fica no alto da coluna da direita. */}
      <div className="grid gap-6 lg:grid-cols-[1.4fr_1fr] lg:grid-rows-[auto_1fr]">
        <div className="min-w-0 lg:col-start-2 lg:row-start-1">
          <LanceCerto
            key={JSON.stringify([aj, raiox.teto.entrada])}
            loteId={lote.id}
            entrada={raiox.teto.entrada}
            ajustes={aj}
            lanceAgora={precoAgora}
            direta={direta}
            judicial={!extra}
            debitosConhecidos={aj.debitos ?? v.debitos.valor ?? 0}
            debitosFicam={v.debitosFicam}
            debitosAuto={v.debitos.fonte === "canal" ? "o vendedor quita" : v.debitos.fonte === "lei" ? "regra legal: não é você" : v.debitos.fonte === "sem-info" ? "não informado: você" : v.debitosFicam ? "edital: você" : "edital: não é você"}
            alerta={aj.consertos == null && raiox.riscos.some((x) => ["mecanica", "motor-nao-testado", "depenado", "alagado"].includes(x.id)) ? `A conta só separa ${brl(raiox.teto.entrada.consertos)} para consertos, e o motor deste carro tem problema ou não foi testado. Peça um orçamento e ponha o valor em Consertos.` : undefined}
          />
        </div>
        <div className="min-w-0 space-y-6 lg:col-start-1 lg:row-span-2 lg:row-start-1">
          {/* Riscos */}
          <Bloco titulo="Riscos encontrados" sub={`${raiox.riscos.length} ${raiox.riscos.length === 1 ? "ponto" : "pontos"}, nota ${raiox.nota} de 100`}>
            {raiox.riscos.length ? (
              <ul className="space-y-4">
                {raiox.riscos.map((x) => (
                  <li key={x.id + x.fonte} className={`border-l-4 py-0.5 pl-3 ${COR_NIVEL[x.nivel]}`}>
                    <div className="flex items-center justify-between gap-2">
                      <p className="font-semibold">{x.titulo}</p>
                      <span className={`shrink-0 text-sm font-semibold ${TEXTO_NIVEL[x.nivel]}`}>{ROTULO_NIVEL[x.nivel]}</span>
                    </div>
                    <p className="text-slate-700">{x.detalhe}</p>
                    {x.trecho && <p className="mt-1 text-sm text-slate-600">No {x.fonte}: “{x.trecho}”</p>}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-slate-600">Nenhum risco encontrado no texto do lote, no edital e no processo.</p>
            )}
          </Bloco>

          {/* Valores e datas */}
          <Bloco titulo="Valores e datas">
            <dl className="grid grid-cols-2 gap-x-6 gap-y-3 sm:grid-cols-3">
              <Dado k="FIPE" v={lote.fipeValor ? `${brl(lote.fipeValor)}` : "—"} sub={lote.fipeModelo ? `${lote.fipeModelo}${lote.fipeReferencia ? `, ${lote.fipeReferencia}` : ""}${lote.fipeAuto && lote.fipeMinimo && lote.fipeMaximo && lote.fipeMinimo < lote.fipeMaximo ? `. Outras versões possíveis: de ${brl(lote.fipeMinimo)} a ${brl(lote.fipeMaximo)}` : ""}` : undefined} />
              {!extra && <Dado k="Avaliação judicial" v={brl(lote.avaliacao)} />}
              {!direta && <Dado k="Lance atual" v={brl(lote.lanceAtual)} />}
              {extra ? (
                <>
                  <Dado k={direta ? "Encerra em" : "Leilão"} v={dataBR(lote.data2aPraca, true)} sub={`${direta ? "oferta no site" : "lance inicial"} ${brl(lote.lanceMinimo2a)}`} />
                  <Dado k="Custo sobre a FIPE" v={pct(v.limites?.pctFipe ?? null)} />
                </>
              ) : (
                <>
                  {v.praca !== "unica" && <Dado k="1ª praça" v={dataBR(lote.data1aPraca, true)} sub={`mínimo ${brl(lote.lanceMinimo1a)}`} />}
                  <Dado k={v.praca === "unica" ? "Leilão (praça única ou 1ª não informada)" : "2ª praça"} v={dataBR(lote.data2aPraca, true)} sub={`mínimo ${brl(lote.lanceMinimo2a)}`} />
                  <Dado k="Lance sobre a avaliação" v={pct(v.pctAvaliacao)} />
                </>
              )}
            </dl>
            {lote.fipeValor && lote.fipeAuto ? (
              <details className="mt-4 rounded-md bg-alerta-claro p-3">
                <summary className="cursor-pointer font-semibold text-alerta">
                  O Radar escolheu a versão da FIPE sozinho. Confira se é a do carro
                </summary>
                <div className="mt-2 space-y-2">
                  <p>Se a versão estiver errada, escolha a certa abaixo.</p>
                  <FipePicker loteId={lote.id} marcaLote={lote.marca} modeloLote={lote.modelo} anoLote={lote.anoModelo} />
                </div>
              </details>
            ) : (
              !lote.fipeValor && (
                <div className="mt-4 space-y-2 rounded-md bg-slate-100 p-3">
                  <p className="font-semibold">Escolher na tabela FIPE</p>
                  <FipePicker loteId={lote.id} marcaLote={lote.marca} modeloLote={lote.modelo} anoLote={lote.anoModelo} />
                </div>
              )
            )}
          </Bloco>

          {/* Processo (só no judicial) */}
          {!extra && <Bloco titulo="Andamento do processo"
            sub={lote.processo ? `${lote.processo}${processo ? `, consultado em ${dataBR(processo.consultadoEm, true)}` : ""}` : "sem número"}
            acao={
              lote.processo ? (
                <form action={atualizarProcessoDoLote.bind(null, lote.id)}>
                  <BotaoEnviar sec carregando="Consultando o tribunal…">Atualizar processo</BotaoEnviar>
                </form>
              ) : null
            }
          >
            {processo?.status === "ok" ? (
              <div className="space-y-4">
                <dl className="grid grid-cols-1 gap-x-6 gap-y-2 text-sm sm:grid-cols-2">
                  <Dado k="Classe" v={processo.classe ?? "—"} />
                  <Dado k="Assunto" v={processo.assunto ?? "—"} />
                  <Dado k="Vara" v={[processo.vara, processo.foro].filter(Boolean).join(", ") || "—"} />
                  <Dado k="Situação" v={processo.situacao ?? "Em andamento"} />
                </dl>
                {processo.partes.length > 0 && (
                  <div className="text-sm">
                    <p className="rotulo">Partes</p>
                    <ul className="space-y-0.5">
                      {processo.partes.slice(0, 6).map((p, i) => (
                        <li key={i}><span className="text-slate-600">{p.tipo}:</span> {p.nome}</li>
                      ))}
                    </ul>
                  </div>
                )}
                <div>
                  <p className="rotulo">Últimas movimentações</p>
                  <ol className="relative space-y-3 border-l-2 border-slate-300 pl-4">
                    {processo.movimentacoes.slice(0, 12).map((m, i) => (
                      <li key={i} className="text-sm">
                        <span className="absolute -left-1.5 mt-1.5 h-3 w-3 rounded-full border-2 border-white bg-marca" />
                        <span className="text-sm text-slate-600">{m.data}</span>
                        <p className="font-medium">{m.titulo}</p>
                        {m.texto && <p className="line-clamp-3 text-slate-600">{m.texto}</p>}
                      </li>
                    ))}
                  </ol>
                </div>
              </div>
            ) : (
              <p className="text-sm text-slate-600">
                {processo?.erro ??
                  (lote.processo
                    ? "Ainda não consultado. Clique em \"Atualizar processo\"."
                    : "Informe o número do processo em \"Editar dados do carro\".")}
              </p>
            )}
          </Bloco>}

          {/* Local */}
          <Bloco titulo="Local e visita">
            <dl className="grid grid-cols-2 gap-x-6 gap-y-2 text-sm">
              <Dado k="Cidade" v={`${lote.cidade ?? "—"}/${lote.uf ?? "SP"}`} />
              <Dado k="Onde o carro está" v={lote.localGuarda ?? (direta ? "Pergunte ao canal" : "Ver no edital")} />
            </dl>
            {(lote.localGuarda || lote.cidade) && (
              <a
                className="elo mt-3 inline-flex min-h-11 items-center"
                target="_blank"
                href={`https://www.google.com/maps/search/${encodeURIComponent(`${lote.localGuarda ?? ""} ${lote.cidade ?? ""} ${lote.uf ?? ""}`)}`}
              >
                Ver no mapa
              </a>
            )}
          </Bloco>

          {/* Conferência humana */}
          <Bloco titulo={direta ? "Conferência antes da oferta" : "Conferência antes do lance"} sub="O Radar confere o que consegue. O resto está explicado">
            <Checklist
              loteId={lote.id}
              itens={direta ? CHECKLIST_DIRETA : extra ? CHECKLIST_EXTRA : CHECKLIST}
              salvos={conferencia?.itens ?? []}
              conferido={conferencia?.conferidoPorHumano ?? false}
              auto={auto}
            />
          </Bloco>
        </div>

        <div className="min-w-0 space-y-6 lg:col-start-2">
          {/* Custo */}
          <Bloco titulo="Quanto sai de verdade">
            <table className="w-full text-sm">
              <tbody>
                <tr className="border-b border-slate-100">
                  <td className="py-1.5">{direta ? "Preço" : "Lance"} ({v.origemLance})</td>
                  <td className="py-1.5 text-right font-medium">{brl(v.lanceBase, 2)}</td>
                </tr>
                {v.custos.map((c) => (
                  <tr key={c.nome} className="border-b border-slate-100">
                    <td className="py-1.5">
                      {c.nome}
                      {c.estimado && <span className="ml-1 text-sm text-slate-600">(estimado)</span>}
                    </td>
                    <td className="py-1.5 text-right">{brl(c.valor, 2)}</td>
                  </tr>
                ))}
                <tr>
                  <td className="pt-2 font-bold">Total</td>
                  <td className="pt-2 text-right text-lg font-bold">{brl(v.custoTotal, 2)}</td>
                </tr>
              </tbody>
            </table>
            {v.economia != null && (
              <p className={`mt-3 rounded-md p-2 text-center font-semibold ${v.economia > 0 ? "bg-bom-claro text-bom" : "bg-ruim-claro text-ruim"}`}>
                {v.economia > 0 ? `Economia de ${brl(v.economia)} sobre a FIPE` : `${brl(-v.economia)} acima da FIPE`}
              </p>
            )}
          </Bloco>

          {/* Pagamento (parcelamento é do judicial) */}
          {!extra && <Bloco titulo="Como pagar">
            {v.parcelamento ? (
              <div className="space-y-3 text-sm">
                <p>
                  Parcelamento (art. 895 do CPC):{" "}
                  <strong className={v.parcelamento.aceita ? "text-bom" : v.parcelamento.aceita === false ? "text-ruim" : "text-alerta"}>
                    {v.parcelamento.aceita ? "aceito pelo edital" : v.parcelamento.aceita === false ? "não aceito, só à vista" : "edital não diz, confirme"}
                  </strong>
                </p>
                <div className="grid grid-cols-2 gap-2">
                  <Tile titulo={`Entrada ${cfg.entradaPct}%`} valor={brl(v.parcelamento.entrada)} />
                  <Tile titulo={`${v.parcelamento.parcelas}x de`} valor={brl(v.parcelamento.parcela)} />
                  <Tile titulo="No dia (entrada + comissão)" valor={brl(v.parcelamento.desembolsoInicial)} />
                  <Tile titulo="À vista (lance + comissão)" valor={brl((v.lanceBase ?? 0) + (v.comissao ?? 0))} />
                </div>
                <p className="text-slate-600">
                  Parcelas pagas ao juízo, corrigidas mensalmente, sem análise de crédito. Lance à vista tem preferência
                  sobre proposta parcelada de mesmo valor.
                </p>
              </div>
            ) : (
              <p className="text-sm text-slate-600">Informe o lance mínimo para simular.</p>
            )}
          </Bloco>}

          {/* Depois do leilão */}
          {v.praca === "encerrado" && !direta && (
            <Bloco titulo="Como terminou">
              {historico.deste.length ? (
                <p>
                  Último lance que o Radar viu: <strong>{brl(historico.deste.at(-1)!.valor)}</strong>, em{" "}
                  {dataBR(historico.deste.at(-1)!.vistoEm, true)}. O preço final costuma ser maior: os lances sobem nos últimos minutos.
                </p>
              ) : (
                <p>O Radar não viu nenhum lance neste carro antes de o leilão acabar.</p>
              )}
              {aj.precoFinal ? (
                <p className="mt-2">
                  Saiu por <strong>{brl(aj.precoFinal)}</strong> (você informou)
                  {lote.fipeValor ? `, ${pct((aj.precoFinal / lote.fipeValor) * 100)} da FIPE` : ""}.
                </p>
              ) : null}
              <form action={salvarPrecoFinal.bind(null, lote.id)} className="mt-3 flex flex-wrap items-end gap-3 border-t border-slate-200 pt-3">
                <div>
                  <label className="rotulo" htmlFor="precoFinal">Por quanto saiu? (R$)</label>
                  <input id="precoFinal" name="precoFinal" inputMode="decimal" className="campo" defaultValue={aj.precoFinal ? aj.precoFinal.toLocaleString("pt-BR") : ""} placeholder="ex.: 31.000" />
                </div>
                <BotaoEnviar>Salvar</BotaoEnviar>
              </form>
              <p className="mt-2 text-sm text-slate-600">
                O valor aparece na página do lote
                {lote.url ? (
                  <>
                    {" "}
                    (<a href={lote.url} target="_blank" rel="noopener noreferrer" className="font-semibold text-marca underline">abrir no site</a>)
                  </>
                ) : null}{" "}
                ou na sua área do leiloeiro. Ele passa a valer na comparação com carros parecidos.
              </p>
            </Bloco>
          )}

          {/* Lances vistos */}
          {(historico.deste.length > 1 || historico.parecidos) && (
            <Bloco titulo="Lances que o Radar viu">
              {historico.parecidos && (
                <p>
                  {historico.parecidos.qtd === 1 ? "Um parecido já encerrou com último lance de " : `${historico.parecidos.qtd} parecidos já encerraram. O do meio parou em `}
                  <strong>{brl(historico.parecidos.mediana)}</strong>
                  {historico.parecidos.pctFipe != null && `, ${pct(historico.parecidos.pctFipe)} da FIPE`}.{" "}
                  {historico.parecidos.finais === historico.parecidos.qtd
                    ? "Preço final informado por você."
                    : historico.parecidos.finais
                      ? `${historico.parecidos.finais} com o preço final que você informou; nos outros, é o último lance visto e o final pode ter sido maior.`
                      : "É o último lance visto: o preço final pode ter sido maior, porque o Radar olha a cada 6 horas."}
                </p>
              )}
              {historico.deste.length > 1 && (
                <ul className="mt-2 divide-y divide-slate-100 text-sm" aria-label="Lances neste carro">
                  {historico.deste.slice(-6).reverse().map((l) => (
                    <li key={l.vistoEm.getTime()} className="flex justify-between gap-3 py-1.5">
                      <span className="text-slate-600">{dataBR(l.vistoEm, true)}</span>
                      <span className="font-semibold">{brl(l.valor)}</span>
                    </li>
                  ))}
                </ul>
              )}
            </Bloco>
          )}

          {/* Veículo */}
          <Bloco titulo="O carro">
            <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
              <Dado k="Marca e modelo" v={[lote.marca, lote.modelo].filter(Boolean).join(" ") || "—"} />
              <Dado k="Ano" v={lote.anoFabricacao || lote.anoModelo ? `${lote.anoFabricacao ?? "?"}/${lote.anoModelo ?? "?"}` : "—"} />
              <Dado k="Placa" v={lote.placa ?? "—"} />
              <Dado k="Chassi" v={lote.chassi ?? "—"} />
              <Dado k="RENAVAM" v={lote.renavam ?? "—"} />
              <Dado k="Km" v={lote.km ? lote.km.toLocaleString("pt-BR") : "—"} />
              <Dado k="Cor e combustível" v={[lote.cor, lote.combustivel].filter(Boolean).join(", ") || "—"} />
            </dl>
          </Bloco>
        </div>
      </div>

      <details className="cartao p-4 sm:p-5">
        <summary className="cursor-pointer font-titulo text-xl font-bold">Editar dados do carro</summary>
        <form action={salvarDadosLote.bind(null, lote.id)} className="mt-4 grid grid-cols-2 gap-3 md:grid-cols-4">
          <Campo nome="titulo" rotulo="Título" valor={lote.titulo} span={4} />
          <Campo nome="marca" rotulo="Marca" valor={lote.marca} />
          <Campo nome="modelo" rotulo="Modelo" valor={lote.modelo} />
          <Campo nome="anoFabricacao" rotulo="Ano fabricação" valor={lote.anoFabricacao} />
          <Campo nome="anoModelo" rotulo="Ano modelo" valor={lote.anoModelo} />
          <Campo nome="placa" rotulo="Placa" valor={lote.placa} />
          <Campo nome="chassi" rotulo="Chassi" valor={lote.chassi} />
          <Campo nome="renavam" rotulo="RENAVAM" valor={lote.renavam} />
          <Campo nome="km" rotulo="Km" valor={lote.km} />
          <Campo nome="cidade" rotulo="Cidade" valor={lote.cidade} />
          <Campo nome="uf" rotulo="UF" valor={lote.uf} />
          <Campo nome="localGuarda" rotulo="Onde o carro está" valor={lote.localGuarda} span={2} />
          <Campo nome="processo" rotulo="Nº do processo (CNJ)" valor={lote.processo} span={2} />
          <Campo nome="vara" rotulo="Vara" valor={lote.vara} span={2} />
          <Campo nome="avaliacao" rotulo="Avaliação (R$)" valor={lote.avaliacao} />
          <Campo nome="fipeValor" rotulo="FIPE (R$)" valor={lote.fipeValor} />
          <Campo nome="lanceAtual" rotulo="Lance atual (R$)" valor={lote.lanceAtual} />
          <Campo nome="comissaoPct" rotulo="Comissão (%)" valor={lote.comissaoPct} />
          <Campo nome="data1aPraca" rotulo="1ª praça" valor={paraInputData(lote.data1aPraca)} tipo="datetime-local" />
          <Campo nome="lanceMinimo1a" rotulo="Mínimo 1ª (R$)" valor={lote.lanceMinimo1a} />
          <Campo nome="data2aPraca" rotulo="2ª praça" valor={paraInputData(lote.data2aPraca)} tipo="datetime-local" />
          <Campo nome="lanceMinimo2a" rotulo="Mínimo 2ª (R$)" valor={lote.lanceMinimo2a} />
          <div>
            <label className="rotulo" htmlFor="aceitaParcelamento">Aceita parcelar?</label>
            <select id="aceitaParcelamento" name="aceitaParcelamento" className="campo" defaultValue={lote.aceitaParcelamento == null ? "" : lote.aceitaParcelamento ? "sim" : "nao"}>
              <option value="">Ler do edital</option>
              <option value="sim">Sim</option>
              <option value="nao">Não</option>
            </select>
          </div>
          <div>
            <label className="rotulo" htmlFor="situacao">Situação</label>
            <select id="situacao" name="situacao" className="campo" defaultValue={lote.situacao}>
              <option value="aberto">Aberto</option>
              <option value="encerrado">Encerrado (não sei quem levou)</option>
              <option value="arrematado">Arrematei</option>
              <option value="perdido">Outro arrematou</option>
              <option value="cancelado">Cancelado</option>
              <option value="suspenso">Suspenso</option>
            </select>
          </div>
          <Campo nome="url" rotulo="Link do lote" valor={lote.url} span={2} />
          <Campo nome="editalUrl" rotulo="Link do edital" valor={lote.editalUrl} span={2} />
          <Area nome="descricao" rotulo="Descrição do lote" valor={lote.descricao} />
          <Area nome="textoEdital" rotulo="Texto do edital" valor={lote.textoEdital} />
          <Area nome="anotacoes" rotulo="Suas anotações" valor={lote.anotacoes} />
          <div className="col-span-2 flex items-center gap-2 md:col-span-4">
            <BotaoEnviar>Salvar e refazer o raio-X</BotaoEnviar>
          </div>
        </form>
        <BotaoExcluir acao={apagarLote.bind(null, lote.id)} nome={nome} />
      </details>
    </div>
  );
}

function Bloco({ titulo, sub, acao, children }: { titulo: string; sub?: string; acao?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section className="cartao p-4 sm:p-5">
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="font-titulo text-xl font-bold leading-tight">{titulo}</h2>
          {sub && <p className="text-sm text-slate-600">{sub}</p>}
        </div>
        {acao}
      </div>
      {children}
    </section>
  );
}

function Tile({ titulo, valor, destaque }: { titulo: string; valor: string; destaque?: boolean }) {
  return (
    <div className="rounded-md bg-slate-100 px-3 py-2">
      <div className="text-sm leading-tight text-slate-600">{titulo}</div>
      <div className={`font-titulo text-xl font-bold ${destaque ? "text-bom" : ""}`}>{valor}</div>
    </div>
  );
}

function Dado({ k, v, sub }: { k: string; v: string; sub?: string }) {
  return (
    <div>
      <dt className="text-sm text-slate-600">{k}</dt>
      <dd className="font-semibold">{v}</dd>
      {sub && <dd className="text-sm text-slate-600">{sub}</dd>}
    </div>
  );
}

function Campo({ nome, rotulo, valor, tipo = "text", span }: { nome: string; rotulo: string; valor?: string | number | null; tipo?: string; span?: number }) {
  const cls = span === 4 ? "col-span-2 md:col-span-4" : span === 2 ? "col-span-2" : "";
  return (
    <div className={cls}>
      <label className="rotulo" htmlFor={nome}>{rotulo}</label>
      <input id={nome} name={nome} type={tipo} defaultValue={valor ?? ""} className="campo" />
    </div>
  );
}

function Area({ nome, rotulo, valor }: { nome: string; rotulo: string; valor?: string | null }) {
  return (
    <div className="col-span-2 md:col-span-4">
      <label className="rotulo" htmlFor={nome}>{rotulo}</label>
      <textarea id={nome} name={nome} rows={4} defaultValue={valor ?? ""} className="campo" />
    </div>
  );
}
