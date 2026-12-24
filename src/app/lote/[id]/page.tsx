import { motivosPrincipais } from "@/components/CardLote";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { alternarFavorito, apagarLote, atualizarProcessoDoLote, salvarAjustes, salvarDadosLote } from "@/app/acoes";
import { BotaoEnviar } from "@/components/BotaoEnviar";
import { Checklist } from "@/components/Checklist";
import { FipePicker } from "@/components/FipePicker";
import { COR_NIVEL, ROTULO_NIVEL, Veredito } from "@/components/Veredito";
import { obterLote } from "@/lib/dados";
import { ABA_EXTRA } from "@/lib/filtros-url";
import { brl, dataBR, paraInputData, pct } from "@/lib/formato";
import { dataDoPreco, precoDa2aPraca } from "@/lib/raiox";
import { CHECKLIST, CHECKLIST_EXTRA } from "@/lib/raiox/conferencia";

const PRACA = { "1a": "1ª praça", "2a": "2ª praça", encerrado: "Encerrado", indefinida: "Não informada" } as const;

export default async function PaginaLote({ params }: PageProps<"/lote/[id]">) {
  await connection();
  const id = Number((await params).id);
  if (!Number.isInteger(id)) notFound();
  const r = await obterLote(id);
  if (!r) notFound();
  const { lote, processo, raiox, cfg, conferencia, leiloeiro, auto } = r;
  const motivos = motivosPrincipais(raiox.riscos, 5);
  const principal = raiox.riscos.find((x) => x.nivel === "critico");
  const v = raiox.valores;
  const aj = lote.ajustes ?? {};
  const de2a = precoDa2aPraca(v);
  const encerra = dataDoPreco(lote, v);
  const extra = lote.tipo === "extrajudicial";

  return (
    <div className="space-y-6">
      <Link href={extra ? ABA_EXTRA : "/"} className="text-sm text-slate-600 hover:underline">
        ← Voltar {extra ? "para Banco e frota" : "ao radar"}
      </Link>

      {/* Cabeçalho no estilo do card */}
      <section className="cartao grid overflow-hidden md:grid-cols-[1.1fr_1fr]">
        <Galeria fotos={lote.fotos.map((f) => f.url)} titulo={lote.titulo} />
        <div className="flex flex-col gap-4 p-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-bold text-marca">{extra ? (lote.origem === "banco" ? "BANCO" : "FROTA DE EMPRESA") : `JUDICIAL · ${PRACA[v.praca].toUpperCase()}`}</span>
              <h1 className="mt-2 text-2xl font-bold leading-tight">{lote.titulo}</h1>
              <p className="mt-1 text-xs font-medium uppercase text-slate-500">
                📍 {lote.cidade ?? "Cidade não informada"}/{lote.uf ?? "SP"} · {leiloeiro?.nome ?? "—"}
              </p>
              {extra && lote.comitente && <p className="mt-1 text-sm text-slate-600">Vendido por {lote.comitente}</p>}
            </div>
            <form action={alternarFavorito.bind(null, lote.id)}>
              <button className="text-2xl" title={lote.favorito ? "Tirar dos favoritos" : "Favoritar"} aria-label="Favoritar">
                {lote.favorito ? "★" : "☆"}
              </button>
            </form>
          </div>
          <Veredito
            v={raiox.veredito}
            conferido={conferencia?.conferidoPorHumano}
            grande
            sub={principal ? (principal.curto ? `${principal.titulo}: ${principal.curto}` : principal.titulo) : undefined}
          />
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            <Tile titulo={v.origemLance} valor={brl(v.lanceBase)} />
            <Tile titulo={de2a ? "Data da 2ª praça" : "Encerramento"} valor={dataBR(encerra, true)} />
            <Tile titulo="Custo total" valor={brl(v.custoTotal)} />
            <Tile titulo="Abaixo da FIPE" valor={pct(v.descontoFipePct)} destaque={(v.descontoFipePct ?? 0) >= cfg.descontoMinimoPct} />
          </div>
          {motivos.length ? (
            <ul className="space-y-1 text-sm" aria-label="Por quê">
              {motivos.map((x) => (
                <li key={x.id + x.fonte} className="flex gap-2">
                  <span className={`w-4 shrink-0 text-center font-bold ${x.nivel === "critico" ? "text-ruim" : x.nivel === "alto" ? "text-alerta" : "text-yellow-700"}`}>
                    {x.nivel === "critico" ? "✕" : x.nivel === "alto" ? "!" : "•"}
                  </span>
                  <span>
                    <span className="font-semibold">{x.titulo}</span>
                    {x.curto && <span className="text-slate-600">: {x.curto}</span>}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="flex gap-2 text-sm text-slate-700">
              <span className="font-bold">✓</span>
              {raiox.resumo}
            </p>
          )}
          <div className="mt-auto flex flex-wrap gap-2">
            {lote.url && <a href={lote.url} target="_blank" rel="noopener noreferrer" className="botao">Ver no leiloeiro ↗</a>}
            {lote.editalUrl && <a href={lote.editalUrl} target="_blank" className="botao-sec">Edital</a>}
            {processo?.urlEsaj && <a href={processo.urlEsaj} target="_blank" className="botao-sec">Processo no e-SAJ</a>}
          </div>
        </div>
      </section>

      <div className="grid gap-6 lg:grid-cols-[1.4fr_1fr]">
        <div className="space-y-6">
          {/* 1. Riscos */}
          <Bloco n={1} titulo="Riscos encontrados" sub={`${raiox.riscos.length} pontos · nota ${raiox.nota}/100`}>
            {raiox.riscos.length ? (
              <ul className="space-y-2">
                {raiox.riscos.map((x) => (
                  <li key={x.id + x.fonte} className={`rounded-lg border-l-4 p-3 ${COR_NIVEL[x.nivel]}`}>
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-sm font-semibold">{x.titulo}</p>
                      <span className="text-[10px] font-bold uppercase opacity-70">{ROTULO_NIVEL[x.nivel]} · {x.fonte}</span>
                    </div>
                    <p className="text-xs">{x.detalhe}</p>
                    {x.trecho && <p className="mt-1 font-mono text-[11px] italic opacity-75">“{x.trecho}”</p>}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-slate-600">Nenhum risco encontrado no texto do lote, no edital e no processo.</p>
            )}
          </Bloco>

          {/* 2. Valores e datas */}
          <Bloco n={2} titulo="Valores e datas">
            <dl className="grid grid-cols-2 gap-x-6 gap-y-3 text-sm sm:grid-cols-3">
              <Dado k="FIPE" v={lote.fipeValor ? `${brl(lote.fipeValor)}` : "—"} sub={lote.fipeModelo ? `${lote.fipeModelo} · ${lote.fipeReferencia}` : undefined} />
              {!extra && <Dado k="Avaliação judicial" v={brl(lote.avaliacao)} />}
              <Dado k="Lance atual" v={brl(lote.lanceAtual)} />
              {extra ? (
                <>
                  <Dado k="Leilão" v={dataBR(lote.data2aPraca, true)} sub={`lance inicial ${brl(lote.lanceMinimo2a)}`} />
                  <Dado k="Custo total / FIPE" v={pct(v.limites?.pctFipe ?? null)} />
                </>
              ) : (
                <>
                  <Dado k="1ª praça" v={dataBR(lote.data1aPraca, true)} sub={`mínimo ${brl(lote.lanceMinimo1a)}`} />
                  <Dado k="2ª praça" v={dataBR(lote.data2aPraca, true)} sub={`mínimo ${brl(lote.lanceMinimo2a)}`} />
                  <Dado k="Lance / avaliação" v={pct(v.pctAvaliacao)} />
                </>
              )}
            </dl>
            {lote.fipeValor && lote.fipeAuto ? (
              <details className="mt-4 rounded-lg bg-amber-50 p-3 text-sm">
                <summary className="cursor-pointer font-medium text-amber-900">
                  FIPE achada automaticamente: confira se a versão é a mesma do carro
                </summary>
                <div className="mt-2 space-y-2">
                  <p className="text-amber-900/80">Se a versão estiver errada, escolha a certa abaixo.</p>
                  <FipePicker loteId={lote.id} marcaLote={lote.marca} modeloLote={lote.modelo} anoLote={lote.anoModelo} />
                </div>
              </details>
            ) : (
              !lote.fipeValor && (
                <div className="mt-4 space-y-2 rounded-lg bg-slate-50 p-3">
                  <p className="text-sm font-medium">Vincular à tabela FIPE</p>
                  <FipePicker loteId={lote.id} marcaLote={lote.marca} modeloLote={lote.modelo} anoLote={lote.anoModelo} />
                </div>
              )
            )}
          </Bloco>

          {/* 3. Processo (só no judicial) */}
          {!extra && <Bloco
            n={3}
            titulo="Andamento do processo"
            sub={lote.processo ? `${lote.processo}${processo ? ` · consultado em ${dataBR(processo.consultadoEm, true)}` : ""}` : "sem número"}
            acao={
              lote.processo ? (
                <form action={atualizarProcessoDoLote.bind(null, lote.id)}>
                  <BotaoEnviar sec carregando="Consultando e-SAJ…">Atualizar processo</BotaoEnviar>
                </form>
              ) : null
            }
          >
            {processo?.status === "ok" ? (
              <div className="space-y-4">
                <dl className="grid grid-cols-1 gap-x-6 gap-y-2 text-sm sm:grid-cols-2">
                  <Dado k="Classe" v={processo.classe ?? "—"} />
                  <Dado k="Assunto" v={processo.assunto ?? "—"} />
                  <Dado k="Vara" v={`${processo.vara ?? "—"} · ${processo.foro ?? ""}`} />
                  <Dado k="Situação" v={processo.situacao ?? "Em andamento"} />
                </dl>
                {processo.partes.length > 0 && (
                  <div className="text-sm">
                    <p className="rotulo">Partes</p>
                    <ul className="space-y-0.5">
                      {processo.partes.slice(0, 6).map((p, i) => (
                        <li key={i}><span className="text-slate-500">{p.tipo}:</span> {p.nome}</li>
                      ))}
                    </ul>
                  </div>
                )}
                <div>
                  <p className="rotulo">Últimas movimentações</p>
                  <ol className="relative space-y-3 border-l border-slate-200 pl-4">
                    {processo.movimentacoes.slice(0, 12).map((m, i) => (
                      <li key={i} className="text-sm">
                        <span className="absolute -left-1.5 mt-1.5 h-3 w-3 rounded-full border-2 border-white bg-marca-2" />
                        <span className="text-xs text-slate-500">{m.data}</span>
                        <p className="font-medium">{m.titulo}</p>
                        {m.texto && <p className="line-clamp-3 text-xs text-slate-600">{m.texto}</p>}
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
                    : "Informe o número do processo em \"Editar dados do lote\".")}
              </p>
            )}
          </Bloco>}

          {/* 4. Local */}
          <Bloco n={extra ? 3 : 4} titulo="Local e visita">
            <dl className="grid grid-cols-2 gap-x-6 gap-y-2 text-sm">
              <Dado k="Cidade" v={`${lote.cidade ?? "—"}/${lote.uf ?? "SP"}`} />
              <Dado k="Onde o carro está" v={lote.localGuarda ?? "Ver no edital"} />
            </dl>
            {(lote.localGuarda || lote.cidade) && (
              <a
                className="mt-3 inline-block text-sm font-medium text-marca-2 underline"
                target="_blank"
                href={`https://www.google.com/maps/search/${encodeURIComponent(`${lote.localGuarda ?? ""} ${lote.cidade ?? ""} ${lote.uf ?? ""}`)}`}
              >
                Ver no mapa ↗
              </a>
            )}
          </Bloco>

          {/* 5. Conferência humana */}
          <Bloco n={extra ? 4 : 5} titulo="Conferência antes do lance" sub="O sistema confere o que dá; o que pede você vem explicado">
            <Checklist
              loteId={lote.id}
              itens={extra ? CHECKLIST_EXTRA : CHECKLIST}
              salvos={conferencia?.itens ?? []}
              conferido={conferencia?.conferidoPorHumano ?? false}
              auto={auto}
            />
          </Bloco>
        </div>

        <div className="space-y-6">
          {/* 6. Custo */}
          <Bloco n={extra ? 5 : 6} titulo="Quanto sai de verdade">
            <table className="w-full text-sm">
              <tbody>
                <tr className="border-b border-slate-100">
                  <td className="py-1.5">Lance ({v.origemLance})</td>
                  <td className="py-1.5 text-right font-medium">{brl(v.lanceBase, 2)}</td>
                </tr>
                {v.custos.map((c) => (
                  <tr key={c.nome} className="border-b border-slate-100">
                    <td className="py-1.5">
                      {c.nome}
                      {c.estimado && <span className="ml-1 text-[10px] text-slate-400">estimado</span>}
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
              <p className={`mt-2 rounded-lg p-2 text-center text-sm font-medium ${v.economia > 0 ? "bg-emerald-50 text-emerald-800" : "bg-red-50 text-red-800"}`}>
                {v.economia > 0 ? `Economia de ${brl(v.economia)} sobre a FIPE` : `${brl(-v.economia)} acima da FIPE`}
              </p>
            )}
            {v.limites && raiox.riscos.some((x) => ["mecanica", "motor-nao-testado", "depenado", "alagado"].includes(x.id)) && (
              <p className="mt-3 rounded-md bg-amber-50 p-2 text-xs text-amber-900">
                O lance máximo abaixo só conta {brl(cfg.extraReparos)} de reparos. O motor deste carro tem problema: tire do lance o preço do conserto.
              </p>
            )}
            {v.limites && (
              <div className="mt-3 grid grid-cols-2 gap-2">
                <Tile titulo={`Lance máximo para revender (${cfg.extraLimiteRevendaPct}% FIPE)`} valor={v.limites.revenda ? brl(v.limites.revenda) : "Não compensa"} />
                <Tile titulo={`Lance máximo para uso próprio (${cfg.extraLimiteUsoPct}% FIPE)`} valor={v.limites.uso ? brl(v.limites.uso) : "Não compensa"} />
              </div>
            )}
            <form action={salvarAjustes.bind(null, lote.id)} className="mt-4 grid grid-cols-2 gap-2 border-t border-slate-100 pt-4">
              <p className="col-span-2 text-xs font-semibold text-slate-600">Simular e ajustar</p>
              <Campo nome="lancePretendido" rotulo="Seu lance (R$)" valor={aj.lancePretendido} />
              <Campo nome="remocao" rotulo="Remoção real (R$)" valor={aj.remocao} />
              <Campo nome="debitos" rotulo="Débitos no Detran (R$)" valor={aj.debitos} />
              <div>
                <label className="rotulo" htmlFor="debitosFicam">Débitos ficam com você?</label>
                <select id="debitosFicam" name="debitosFicam" className="campo" defaultValue={aj.debitosFicam == null ? "" : aj.debitosFicam ? "sim" : "nao"}>
                  <option value="">Automático ({v.debitos.fonte === "lei" ? "regra legal: não" : v.debitos.fonte === "sem-info" ? "não informado: sim" : v.debitosFicam ? "edital: sim" : "edital: não"})</option>
                  <option value="sim">Sim</option>
                  <option value="nao">Não</option>
                </select>
              </div>
              <Campo nome="vendaEstimada" rotulo="Venda estimada (R$)" valor={aj.vendaEstimada} />
              <div className="flex items-end">
                <BotaoEnviar>Recalcular</BotaoEnviar>
              </div>
            </form>
          </Bloco>

          {/* 7. Pagamento (parcelamento é do judicial) */}
          {!extra && <Bloco n={7} titulo="Como pagar">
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
                <p className="text-xs text-slate-500">
                  Parcelas pagas ao juízo, corrigidas mensalmente, sem análise de crédito. Lance à vista tem preferência
                  sobre proposta parcelada de mesmo valor.
                </p>
              </div>
            ) : (
              <p className="text-sm text-slate-600">Informe o lance mínimo para simular.</p>
            )}
          </Bloco>}

          {/* 8. Revenda */}
          <Bloco n={extra ? 6 : 8} titulo="Se for revender">
            {v.revenda ? (
              <div className="grid grid-cols-2 gap-2">
                <Tile titulo={`Venda (${aj.vendaEstimada ? "sua estimativa" : `${cfg.vendaPctFipe}% FIPE`})`} valor={brl(v.revenda.vendaEstimada)} />
                <Tile titulo={extra ? "Custo total (já com reparos)" : "Preparação"} valor={brl(extra ? v.custoTotal : cfg.custoPreparacao)} />
                <Tile titulo="Lucro estimado" valor={brl(v.revenda.lucro)} destaque={v.revenda.lucro > 0} />
                <Tile titulo="Margem sobre o investido" valor={pct(v.revenda.margemPct)} destaque={v.revenda.margemPct > 15} />
              </div>
            ) : (
              <p className="text-sm text-slate-600">Vincule a FIPE para estimar a revenda.</p>
            )}
          </Bloco>

          {/* 9. Veículo */}
          <Bloco n={extra ? 7 : 9} titulo="Identificação do veículo">
            <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
              <Dado k="Marca / modelo" v={[lote.marca, lote.modelo].filter(Boolean).join(" ") || "—"} />
              <Dado k="Ano" v={lote.anoFabricacao || lote.anoModelo ? `${lote.anoFabricacao ?? "?"}/${lote.anoModelo ?? "?"}` : "—"} />
              <Dado k="Placa" v={lote.placa ?? "—"} />
              <Dado k="Chassi" v={lote.chassi ?? "—"} />
              <Dado k="RENAVAM" v={lote.renavam ?? "—"} />
              <Dado k="Km" v={lote.km ? lote.km.toLocaleString("pt-BR") : "—"} />
              <Dado k="Cor / combustível" v={[lote.cor, lote.combustivel].filter(Boolean).join(" · ") || "—"} />
            </dl>
          </Bloco>
        </div>
      </div>

      <details className="cartao p-5">
        <summary className="cursor-pointer font-semibold">Editar dados do lote</summary>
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
        <form action={apagarLote.bind(null, lote.id)} className="mt-6 border-t border-slate-100 pt-4">
          <button className="text-sm font-medium text-ruim hover:underline">Excluir este lote</button>
        </form>
      </details>
    </div>
  );
}

function Bloco({ n, titulo, sub, acao, children }: { n: number; titulo: string; sub?: string; acao?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section className="cartao p-5">
      <div className="mb-4 flex items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-marca text-xs font-bold text-white">{n}</span>
          <div>
            <h2 className="font-semibold leading-7">{titulo}</h2>
            {sub && <p className="text-xs text-slate-500">{sub}</p>}
          </div>
        </div>
        {acao}
      </div>
      {children}
    </section>
  );
}

function Tile({ titulo, valor, destaque }: { titulo: string; valor: string; destaque?: boolean }) {
  return (
    <div className="rounded-lg border border-slate-200 px-3 py-2">
      <div className={`text-base font-bold ${destaque ? "text-bom" : ""}`}>{valor}</div>
      <div className="text-[10px] uppercase leading-tight text-slate-500">{titulo}</div>
    </div>
  );
}

function Dado({ k, v, sub }: { k: string; v: string; sub?: string }) {
  return (
    <div>
      <dt className="text-xs text-slate-500">{k}</dt>
      <dd className="font-medium">{v}</dd>
      {sub && <dd className="text-xs text-slate-500">{sub}</dd>}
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
      <textarea id={nome} name={nome} rows={4} defaultValue={valor ?? ""} className="campo font-mono text-xs" />
    </div>
  );
}

function Galeria({ fotos, titulo }: { fotos: string[]; titulo: string }) {
  if (!fotos.length) return <div className="grid min-h-56 place-items-center bg-slate-200 text-6xl text-slate-400">🚗</div>;
  return (
    <div className="bg-slate-900">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={fotos[0]} alt={titulo} className="aspect-[4/3] w-full object-cover" />
      {fotos.length > 1 && (
        <div className="flex gap-1 overflow-x-auto p-1">
          {fotos.slice(1).map((f) => (
            <a key={f} href={f} target="_blank" className="shrink-0">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={f} alt="" className="h-14 w-20 rounded object-cover" />
            </a>
          ))}
        </div>
      )}
    </div>
  );
}
