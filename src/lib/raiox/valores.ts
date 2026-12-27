import { canalDe, foraDoJudicial } from "./canais";
import { analisarDebitos, decidirDebitos } from "./debitos";
import { normalizar } from "./texto";
import { lanceParaRevender, lanceParaUsar, type EntradaLance } from "./lance";
import type { Config, Custo, LoteRaioX, Praca, Risco, Teto, Valores } from "./tipos";

const r2 = (n: number) => Math.round(n * 100) / 100;

/**
 * O edital mostra que a 1ª praça já passou? Serve para sites que apagam a data da 1ª quando ela termina.
 * Vale a última data do trecho da 1ª ("início dia 11/11, encerramento dia 13/11"), antes de falar da 2ª.
 */
function editalMostra1aPassada(texto: string, agora: Date): boolean {
  const m = /(?:\b1\s*[ªaºo°]\.?|\bprimeir[ao])\s*(?:pra[çc]a|leil[ãa]o|hasta|preg[ãa]o)([\s\S]{0,220})/gi;
  for (const [, resto] of texto.matchAll(m)) {
    const trecho = resto.split(/\b2\s*[ªaºo°]|\bsegund[ao]/i)[0];
    const datas = [...trecho.matchAll(/(\d{2})\/(\d{2})\/(20\d{2})/g)].map((d) => new Date(`${d[3]}-${d[2]}-${d[1]}T23:59:59-03:00`).getTime()).filter(Number.isFinite);
    if (datas.length) return Math.max(...datas) < agora.getTime();
  }
  return false;
}

/** Em que praça o leilão está agora. Só é 2ª quando há prova de que a 1ª já passou. */
export function pracaAtual(lote: LoteRaioX, agora: Date): Praca {
  const d1 = lote.data1aPraca?.getTime();
  const d2 = lote.data2aPraca?.getTime();
  const t = agora.getTime();
  if (d2 && t > d2) return "encerrado";
  if (d1 && t <= d1) return "1a";
  if (d2) return d1 || foraDoJudicial(lote.tipo) || editalMostra1aPassada([lote.textoEdital, lote.descricao].filter(Boolean).join("\n"), agora) ? "2a" : "unica";
  if (d1) return "encerrado";
  return "indefinida";
}

/**
 * O lote entra no radar?
 * - 2ª praça ou praça única: sempre;
 * - 1ª praça: só com desconto sobre a FIPE de pelo menos `desconto1aPracaPct`, medido no preço da 1ª;
 * - 1ª praça sem FIPE ou sem preço: entra (não dá para medir, então não descarta);
 * - encerrado: não. Sem datas (importado à mão, incompleto): sim, para você completar.
 */
export function entraNoRadar(v: Pick<Valores, "praca" | "descontoFipePct">, cfg: Config): boolean {
  if (v.praca === "encerrado") return false;
  if (v.praca !== "1a" || v.descontoFipePct == null) return true;
  return v.descontoFipePct >= cfg.desconto1aPracaPct;
}

/** Data do leilão da praça em que o carro está. */
export function dataDoPreco(lote: Pick<LoteRaioX, "data1aPraca" | "data2aPraca">, v: Pick<Valores, "praca">): Date | null {
  return (v.praca === "1a" ? lote.data1aPraca : (lote.data2aPraca ?? lote.data1aPraca)) ?? null;
}

/** Lê no texto se os débitos do veículo ficam com quem arremata (null = o texto não diz). */
export function debitosFicamComArrematante(texto: string): boolean | null {
  return decidirDebitos(texto)?.ficam ?? null;
}

/** Lê se o edital fala em parcelamento (art. 895 do CPC). */
export function aceitaParcelamento(texto: string): boolean | null {
  const t = normalizar(texto);
  if (!t) return null;
  if (/(nao (sera|serao) (aceit|admitid)\w*|vedad\w*|nao (se )?admit\w*)[^.]{0,60}(parcel|prestac)/.test(t)) return false;
  if (/(somente|apenas|exclusivamente) a vista/.test(t)) return false;
  if (/art(igo|\.)? ?895|parcelad|parcelament|em ate \d+ (parcelas|prestacoes|vezes)/.test(t)) return true;
  return null;
}

export function calcularValores(lote: LoteRaioX, cfg: Config, agora = new Date()): Valores {
  const praca = pracaAtual(lote, agora);
  const ajustes = lote.ajustes ?? {};
  const textoTodo = [lote.descricao, lote.textoEdital].filter(Boolean).join("\n");

  const lanceMinimoVigente =
    praca === "1a" ? (lote.lanceMinimo1a ?? lote.avaliacao ?? null) : (lote.lanceMinimo2a ?? null);

  let lanceBase: number | null = null;
  let origemLance = "sem lance informado";
  if (ajustes.lancePretendido) {
    lanceBase = ajustes.lancePretendido;
    origemLance = "seu lance pretendido";
  } else if (lote.lanceAtual && lote.lanceAtual >= (lanceMinimoVigente ?? 0)) {
    lanceBase = lote.lanceAtual;
    origemLance = "lance atual";
  } else if (lanceMinimoVigente) {
    lanceBase = lanceMinimoVigente;
    origemLance = praca === "1a" ? "lance mínimo da 1ª praça" : praca === "2a" ? "lance mínimo da 2ª praça" : "lance mínimo";
  }

  const direta = lote.tipo === "direta";
  const extra = foraDoJudicial(lote.tipo);
  const canal = direta ? canalDe(lote.fonte) : undefined;
  if (extra && origemLance.startsWith("lance mínimo")) origemLance = direta ? "oferta no site" : "lance inicial";

  const comissaoPct = lote.comissaoPct ?? (direta ? (canal?.comissaoPct ?? 0) : cfg.comissaoPct);
  const comissao = lanceBase != null ? r2((lanceBase * comissaoPct) / 100) : null;

  const debitos = analisarDebitos(lote);
  const debitosFicam = debitos.ficam;

  const custos: Custo[] = [];
  if (direta) {
    if (comissao) custos.push({ nome: `Taxa sobre o preço (${comissaoPct}%)`, valor: comissao, estimado: true, chave: "comissao" });
  } else if (comissao != null) custos.push({ nome: `Comissão do leiloeiro (${comissaoPct}%)`, valor: comissao, estimado: false, chave: "comissao" });
  custos.push({
    nome: "Remoção / guincho",
    valor: ajustes.remocao ?? cfg.custoRemocao,
    estimado: ajustes.remocao == null,
    chave: "remocao",
  });
  if (extra) {
    if (canal) custos.push({ ...canal.taxa, estimado: true });
    else if (!direta) custos.push({ nome: "Taxas do leiloeiro (pátio, documentação)", valor: lote.taxas ?? cfg.extraTaxas, estimado: lote.taxas == null });
    if (lote.uf && lote.uf.toUpperCase() !== "SP") custos.push({ nome: lote.uf === "?" ? "Frete (local não informado)" : `Frete de ${lote.uf.toUpperCase()} para SP`, valor: cfg.extraFrete, estimado: true });
    custos.push({ nome: ajustes.consertos != null ? "Consertos" : "Reserva para reparos", valor: ajustes.consertos ?? cfg.extraReparos, estimado: ajustes.consertos == null, chave: "consertos" });
  }
  // No judicial não há reserva padrão: taxas só quando o site informa, conserto só quando você orçou.
  else {
    if (lote.taxas) custos.push({ nome: "Taxas do leiloeiro (vistoria, remoção)", valor: lote.taxas, estimado: false });
    if (ajustes.consertos) custos.push({ nome: "Consertos", valor: ajustes.consertos, estimado: false, chave: "consertos" });
  }
  custos.push({ nome: "Transferência + vistoria (Detran-SP)", valor: cfg.custoTransferencia, estimado: true });
  if (debitosFicam && debitos.valor) {
    custos.push({
      nome: ajustes.debitos != null ? "Débitos que ficam com você (IPVA, multas)" : "Débitos que ficam com você (valor citado no edital)",
      valor: debitos.valor,
      estimado: ajustes.debitos == null,
      chave: "debitos",
    });
  }

  const custoTotal = lanceBase != null ? r2(lanceBase + custos.reduce((s, c) => s + c.valor, 0)) : null;

  const fipe = lote.fipeValor ?? null;
  const descontoFipePct =
    fipe && custoTotal != null ? r2(((fipe - custoTotal) / fipe) * 100) : null;
  const economia = fipe && custoTotal != null ? r2(fipe - custoTotal) : null;
  // Lance máximo = o que sobra do limite depois dos custos fixos e da comissão.
  const fixos = custos.reduce((s, c) => s + c.valor, 0) - (comissao ?? 0);
  const lanceAte = (pct: number) => Math.max(0, Math.floor(((fipe ?? 0) * pct) / 100 - fixos) / (1 + comissaoPct / 100));
  const pctRevenda = direta ? cfg.diretaLimiteRevendaPct : cfg.extraLimiteRevendaPct;
  const pctUso = direta ? cfg.diretaLimiteUsoPct : cfg.extraLimiteUsoPct;
  const limites =
    extra && fipe
      ? {
          pctRevenda,
          pctUso,
          revenda: Math.floor(lanceAte(pctRevenda)),
          uso: Math.floor(lanceAte(pctUso)),
          pctFipe: custoTotal != null ? r2((custoTotal / fipe) * 100) : null,
        }
      : null;
  const pctAvaliacao =
    lote.avaliacao && lanceBase != null ? r2((lanceBase / lote.avaliacao) * 100) : null;

  const aceita = lote.aceitaParcelamento ?? aceitaParcelamento(textoTodo);
  const parcelamento =
    lanceBase != null && !extra
      ? (() => {
          const entrada = r2((lanceBase * cfg.entradaPct) / 100);
          const parcela = r2((lanceBase - entrada) / cfg.parcelas);
          return {
            aceita,
            entrada,
            parcela,
            parcelas: cfg.parcelas,
            desembolsoInicial: r2(entrada + (comissao ?? 0)),
          };
        })()
      : null;

  const revenda =
    custoTotal != null && (fipe || ajustes.vendaEstimada)
      ? (() => {
          const vendaEstimada = ajustes.vendaEstimada ?? r2(((fipe as number) * cfg.vendaPctFipe) / 100);
          // No extrajudicial, ou com o conserto orçado, os reparos já estão no custo total.
          const preparacao = extra || ajustes.consertos != null ? 0 : cfg.custoPreparacao;
          const lucro = r2(vendaEstimada - custoTotal - preparacao);
          return { vendaEstimada, lucro, margemPct: r2((lucro / (custoTotal + preparacao)) * 100) };
        })()
      : null;

  return {
    limites,
    praca,
    lanceBase,
    origemLance,
    lanceMinimoVigente,
    comissao,
    custos,
    custoTotal,
    descontoFipePct,
    economia,
    pctAvaliacao,
    debitosFicam,
    debitos,
    parcelamento,
    revenda,
  };
}

/**
 * Lucro que o carro precisa dar, pelo risco: o mínimo dos ajustes, mais 5 pontos por risco alto
 * (até 35%). Com risco crítico, 35% direto.
 */
export function lucroPeloRisco(riscos: Pick<Risco, "nivel">[], cfg: Config): number {
  const TOPO = 35;
  if (riscos.some((r) => r.nivel === "critico")) return Math.max(TOPO, cfg.lucroMinimoPct);
  const altos = riscos.filter((r) => r.nivel === "alto").length;
  return Math.max(cfg.lucroMinimoPct, Math.min(TOPO, cfg.lucroMinimoPct + altos * 5));
}

/** Lance máximo para revender e para usar. No banco, frota e venda direta segue os limites sobre a FIPE dos ajustes. */
export function calcularTeto(lote: LoteRaioX, v: Valores, cfg: Config, riscos: Pick<Risco, "nivel">[]): Teto {
  const fipe = lote.fipeValor ?? 0;
  const extra = foraDoJudicial(lote.tipo);
  const aj = lote.ajustes ?? {};
  const de = (chave: Custo["chave"]) => v.custos.find((c) => c.chave === chave)?.valor ?? 0;
  const pctRevenda = lote.tipo === "direta" ? cfg.diretaLimiteRevendaPct : cfg.extraLimiteRevendaPct;
  const lucroPct =
    aj.lucroPct ?? (extra ? Math.max(0, r2((cfg.vendaPctFipe / Math.max(1, pctRevenda) - 1) * 100)) : lucroPeloRisco(riscos, cfg));
  const entrada: EntradaLance = {
    fipe,
    venda: aj.vendaEstimada ?? r2((fipe * cfg.vendaPctFipe) / 100),
    comissaoPct: lote.comissaoPct ?? (lote.tipo === "direta" ? (canalDe(lote.fonte)?.comissaoPct ?? 0) : cfg.comissaoPct),
    remocao: de("remocao"),
    consertos: extra ? de("consertos") : (aj.consertos ?? cfg.custoPreparacao),
    debitos: de("debitos"),
    outros: v.custos.filter((c) => !c.chave).reduce((s, c) => s + c.valor, 0),
    lucroPct,
    usoPct: extra ? (lote.tipo === "direta" ? cfg.diretaLimiteUsoPct : cfg.extraLimiteUsoPct) : 100 - cfg.descontoMinimoPct,
  };
  return { entrada, revenda: entrada.venda ? lanceParaRevender(entrada).lance : null, uso: fipe ? lanceParaUsar(entrada).lance : null };
}
