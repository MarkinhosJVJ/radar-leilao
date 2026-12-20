import { normalizar } from "./texto";
import type { Config, Custo, LoteRaioX, Praca, Valores } from "./tipos";

const r2 = (n: number) => Math.round(n * 100) / 100;

/** Em que praça o leilão está agora. */
export function pracaAtual(lote: LoteRaioX, agora: Date): Praca {
  const d1 = lote.data1aPraca?.getTime();
  const d2 = lote.data2aPraca?.getTime();
  const t = agora.getTime();
  if (d2 && t > d2) return "encerrado";
  if (d1 && t <= d1) return "1a";
  if (d2) return "2a";
  if (d1) return t > d1 ? "encerrado" : "1a";
  return "indefinida";
}

/**
 * O lote entra no radar? Foco é a 2ª praça:
 * - 2ª praça ou praça única: sempre;
 * - 1ª praça com a 2ª já marcada: sim (é oportunidade de 2ª praça que vem aí);
 * - só 1ª praça: com desconto sobre a FIPE de pelo menos `desconto1aPracaPct`, ou sem FIPE
 *   ainda (não dá para medir, então não descarta: pode ser uma ótima oportunidade);
 * - encerrado: não. Sem datas (importado à mão, incompleto): sim, para você completar.
 */
export function entraNoRadar(lote: LoteRaioX, v: Valores, cfg: Config): boolean {
  if (v.praca === "encerrado") return false;
  if (v.praca !== "1a") return true;
  if (lote.data2aPraca || lote.lanceMinimo2a) return true;
  if (v.descontoFipePct == null) return true;
  return v.descontoFipePct >= cfg.desconto1aPracaPct;
}

/**
 * Lê no texto do edital/lote se os débitos do veículo (IPVA, multas, licenciamento)
 * ficam com quem arremata. Pela regra geral (art. 130, par. único, do CTN e art. 908,
 * §1º, do CPC) eles se sub-rogam no preço, mas o edital pode dizer o contrário.
 */
export function debitosFicamComArrematante(texto: string): boolean | null {
  const t = normalizar(texto);
  if (!t) return null;
  const ficam =
    /(debitos?|ipva|multas?|licenciamento|tributos?)[^.]{0,120}(por conta|a cargo|de responsabilidade|sob responsabilidade|serao suportad\w+ pelo|pagos? pelo)[^.]{0,30}(do |pelo )?arrematante/.test(t) ||
    /arrematante[^.]{0,60}(arcara|responsavel|respondera|devera (pagar|quitar|arcar))[^.]{0,80}(debitos?|ipva|multas?|licenciamento|tributos?)/.test(t);
  if (ficam) return true;
  const naoFicam =
    /sub-?rog/.test(t) ||
    /livres? e desembaracad/.test(t) ||
    /(debitos?|ipva|multas?)[^.]{0,80}(nao serao|nao sera|nao ficam|nao ficarao)[^.]{0,40}(responsabilidade|cargo)?[^.]{0,30}arrematante/.test(t) ||
    /(debitos?|ipva|multas?)[^.]{0,80}(serao|sera) (quitad|pag|deduzid)\w*[^.]{0,40}(produto|preco) da (arrematacao|alienacao|venda)/.test(t);
  if (naoFicam) return false;
  return null;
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
  } else if (lote.lanceMinimo2a) {
    lanceBase = lote.lanceMinimo2a;
    origemLance = "lance mínimo da 2ª praça";
  } else if (lanceMinimoVigente) {
    lanceBase = lanceMinimoVigente;
    origemLance = "lance mínimo vigente";
  }

  const comissaoPct = lote.comissaoPct ?? cfg.comissaoPct;
  const comissao = lanceBase != null ? r2((lanceBase * comissaoPct) / 100) : null;

  const debitosFicam = ajustes.debitosFicam ?? debitosFicamComArrematante(textoTodo);

  const custos: Custo[] = [];
  if (comissao != null) custos.push({ nome: `Comissão do leiloeiro (${comissaoPct}%)`, valor: comissao, estimado: false });
  custos.push({
    nome: "Remoção / guincho",
    valor: ajustes.remocao ?? cfg.custoRemocao,
    estimado: ajustes.remocao == null,
  });
  custos.push({ nome: "Transferência + vistoria (Detran-SP)", valor: cfg.custoTransferencia, estimado: true });
  if (debitosFicam && ajustes.debitos != null) {
    custos.push({ nome: "Débitos que ficam com você (IPVA, multas)", valor: ajustes.debitos, estimado: false });
  }

  const custoTotal = lanceBase != null ? r2(lanceBase + custos.reduce((s, c) => s + c.valor, 0)) : null;

  const fipe = lote.fipeValor ?? null;
  const descontoFipePct =
    fipe && custoTotal != null ? r2(((fipe - custoTotal) / fipe) * 100) : null;
  const economia = fipe && custoTotal != null ? r2(fipe - custoTotal) : null;
  const pctAvaliacao =
    lote.avaliacao && lanceBase != null ? r2((lanceBase / lote.avaliacao) * 100) : null;

  const aceita = lote.aceitaParcelamento ?? aceitaParcelamento(textoTodo);
  const parcelamento =
    lanceBase != null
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
          const lucro = r2(vendaEstimada - custoTotal - cfg.custoPreparacao);
          return { vendaEstimada, lucro, margemPct: r2((lucro / (custoTotal + cfg.custoPreparacao)) * 100) };
        })()
      : null;

  return {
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
    parcelamento,
    revenda,
  };
}
