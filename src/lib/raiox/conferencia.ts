import { foraDoJudicial } from "./canais";
import type { Config, ProcessoRaioX, RaioX, Risco, LoteRaioX } from "./tipos";
/** O que não dá para automatizar 100%: a ficha guia a pessoa e guarda o resultado. */
export type ItemChecklist = { id: string; titulo: string; como: string; link?: string };

export const CHECKLIST: ItemChecklist[] = [
  {
    id: "leiloeiro-oficial",
    titulo: "Leiloeiro é oficial e o site é o verdadeiro",
    como: "Procure o nome do leiloeiro na consulta pública do TJSP e confira se o endereço do site é exatamente o mesmo.",
    link: "https://www.tjsp.jus.br/auxiliaresjustica/auxiliarjustica/consultapublica",
  },
  {
    id: "edital-lido",
    titulo: "Edital lido por inteiro",
    como: "Confirme no edital: lance mínimo da 2ª praça, comissão, prazo de pagamento, parcelamento e quem paga os débitos.",
  },
  {
    id: "ipva",
    titulo: "IPVA consultado pelo RENAVAM",
    como: "Consulte os débitos de IPVA na Secretaria da Fazenda de SP com o RENAVAM do edital.",
    link: "https://www.ipva.fazenda.sp.gov.br/IPVANET_Consulta/Consulta.aspx",
  },
  {
    id: "multas-restricoes",
    titulo: "Multas e restrições no Detran-SP",
    como: "Consulte multas, licenciamento e restrições (furto, RENAJUD, alienação) pela placa e RENAVAM.",
    link: "https://www.detran.sp.gov.br",
  },
  {
    id: "processo-lido",
    titulo: "Últimas decisões do processo lidas",
    como: "Abra o processo e leia as últimas decisões: veja se há acordo, recurso ou pedido de suspensão do leilão.",
  },
  {
    id: "visita",
    titulo: "Carro visto (ou fotos conferidas)",
    como: "Se a visitação for permitida, vá ao pátio ou mande alguém de confiança. Confira chassi, motor e estado geral.",
  },
  {
    id: "dinheiro",
    titulo: "Dinheiro separado",
    como: "Tenha entrada + comissão disponíveis no prazo do edital (normalmente 24 h após o leilão).",
  },
];

/** Ficha dos leilões de banco e frota (sem processo judicial). */
export const CHECKLIST_EXTRA: ItemChecklist[] = [
  {
    id: "leiloeiro-oficial",
    titulo: "Leiloeiro é oficial e o site é o verdadeiro",
    como: "Procure o nome do leiloeiro na Junta Comercial e confira o endereço do site. Site falso de leilão é golpe comum.",
    link: "https://www.institucional.jucesp.sp.gov.br",
  },
  {
    id: "edital-lido",
    titulo: "Condições de venda lidas",
    como: "Confira comissão, taxas de pátio e documentação, prazo de pagamento, prazo do documento e se a venda depende de aprovação do vendedor.",
  },
  {
    id: "multas-restricoes",
    titulo: "Débitos e restrições consultados",
    como: "Peça a placa completa ao leiloeiro e consulte multas, IPVA, restrições e passagem por leilão ou sinistro.",
    link: "https://www.detran.sp.gov.br",
  },
  {
    id: "visita",
    titulo: "Carro visto, de preferência com mecânico",
    como: "Vá na visitação. Peça para ligar o motor e confira chassi, câmbio, pneus e sinais de batida ou enchente.",
  },
  {
    id: "seguro",
    titulo: "Seguro cotado",
    como: "Cote antes do lance: algumas seguradoras recusam ou pagam menos por carro de leilão.",
  },
  {
    id: "dinheiro",
    titulo: "Lance máximo definido",
    como: "Anote o seu limite antes e não passe dele: o preço costuma subir nos últimos minutos.",
  },
];

/** Ficha da venda direta (sem leilão). */
export const CHECKLIST_DIRETA: ItemChecklist[] = [
  {
    id: "comprador",
    titulo: "Seu cadastro pode comprar este carro",
    como: "Confirme com o canal se o evento aceita CPF e se o seu cadastro já foi aprovado. Eles podem levar um dia para liberar.",
  },
  {
    id: "laudo",
    titulo: "Laudo cautelar lido",
    como: "Peça o laudo completo. Veja se está aprovado ou com apontamentos: batida, chassi, motor trocado, pintura.",
  },
  {
    id: "multas-restricoes",
    titulo: "Débitos e restrições consultados",
    como: "Peça a placa e consulte multas, IPVA, restrições e se já aparece registro de venda direta ou de leilão.",
    link: "https://www.detran.sp.gov.br",
  },
  {
    id: "visita",
    titulo: "Carro visto, de preferência com mecânico",
    como: "Agende a visita antes da oferta. Ligue o motor e confira chassi, câmbio, pneus e sinais de batida ou enchente.",
  },
  {
    id: "dinheiro",
    titulo: "Dinheiro na sua conta e limite definido",
    como: "O pagamento é à vista e o prazo é curto. Só faça oferta com o valor já disponível na conta em seu nome.",
  },
];

/**
 * O que o sistema já conferiu sozinho em cada item da ficha.
 * ok/problema = conferido pelo sistema; voce = depende de você (e o porquê).
 */
export type ItemAuto = { status: "ok" | "problema" | "voce"; texto: string; link?: string };

const pctDe = (n: number) => `${Math.round(n)}%`;

type Entrada = {
  lote: LoteRaioX & {
    fonte?: string | null;
    url?: string | null;
    editalUrl?: string | null;
    placa?: string | null;
    renavam?: string | null;
    localGuarda?: string | null;
  };
  raiox: RaioX;
  processo: ProcessoRaioX | null;
  leiloeiro: { nome: string; site: string } | null;
  cfg: Config;
};

/** Leiloeiros cujo site o sistema lê direto (sites conhecidos de leiloeiros oficiais do TJSP). */
const SITES_DIRETOS = new Set(["mega", "zuk", "lance-judicial", "sodre"]);

const host = (u?: string | null) => {
  try {
    return u ? new URL(u).hostname.replace(/^www\./, "") : "";
  } catch {
    return "";
  }
};
const reais = (n: number) => n.toLocaleString("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: 0 });
const lista = (rs: Risco[]) => rs.map((r) => r.titulo).join("; ");

export function conferenciaAutomatica({ lote, raiox, processo, leiloeiro, cfg }: Entrada): Record<string, ItemAuto> {
  const v = raiox.valores;
  const d = v.debitos;
  const riscos = raiox.riscos;
  const tem = (...ids: string[]) => riscos.filter((r) => ids.includes(r.id));
  const out: Record<string, ItemAuto> = {};

  if (foraDoJudicial(lote.tipo)) {
    const restr = tem("alienacao", "restricao", "adulteracao", "sinistro", "sucata");
    if (restr.length) out["multas-restricoes"] = { status: "problema", texto: `O texto do lote cita: ${lista(restr)}.` };
    const laudo = lote.tipo === "direta" ? /laudo cautelar (aprovado|reprovado)/i.exec(lote.descricao ?? "")?.[1].toLowerCase() : undefined;
    if (laudo) out.laudo = laudo === "aprovado" ? { status: "voce", texto: "O site mostra o laudo como aprovado. Leia o laudo completo." } : { status: "problema", texto: "O site mostra o laudo como reprovado. Leia o motivo." };
    if (lote.tipo === "direta" && lote.comprador) {
      out.comprador =
        lote.comprador === "cpf"
          ? { status: "ok", texto: "Este carro está aberto a CPF. Falta só o seu cadastro estar aprovado." }
          : { status: "problema", texto: "Este canal só vende para CNPJ de comércio de veículos." };
    }
    if (v.limites) {
      out.dinheiro = {
        status: "voce",
        texto: `Pelo seu limite: até ${reais(v.limites.revenda)} para revender (${pctDe(v.limites.pctRevenda)} da FIPE) ou ${reais(v.limites.uso)} para uso próprio (${pctDe(v.limites.pctUso)}).`,
      };
    }
    return out;
  }

  // 1. Leiloeiro e site
  const siteLote = host(lote.url);
  if (lote.fonte && SITES_DIRETOS.has(lote.fonte)) {
    out["leiloeiro-oficial"] = {
      status: "ok",
      texto: `O sistema leu este lote direto do site ${siteLote || host(leiloeiro?.site)} (${leiloeiro?.nome ?? lote.fonte}), não de link enviado por terceiros. Só dê lance por esse endereço.`,
    };
  } else if (lote.fonte === "publicjud") {
    out["leiloeiro-oficial"] = {
      status: "voce",
      texto: `Achado no Publicjud (portal de editais). O leilão acontece em ${siteLote || "site do leiloeiro"}: confira o nome ${leiloeiro?.nome ?? ""} na lista oficial do TJSP (o site do TJSP não permite consulta automática).`,
      link: CHECKLIST[0].link,
    };
  } else {
    out["leiloeiro-oficial"] = { status: "voce", texto: "Lote importado à mão: confira o leiloeiro na lista oficial do TJSP.", link: CHECKLIST[0].link };
  }

  // 2. Edital
  if (lote.textoEdital?.trim()) {
    const parc = v.parcelamento?.aceita == null ? "não fala" : v.parcelamento.aceita ? "aceita" : "não aceita";
    const deb = d.ficam ? `ficam com você${d.valor != null ? ` (${reais(d.valor)})` : ""}` : "saem do preço";
    out["edital-lido"] = {
      status: tem("direitos", "sucata", "alienacao", "nao-localizado").length ? "problema" : "ok",
      texto: `Lido pelo sistema. Débitos: ${deb} (${d.fonte === "lei" ? "edital não trata; vale a lei" : "edital"}). Parcelamento: ${parc}. Comissão: ${lote.comissaoPct ?? cfg.comissaoPct}%.${
        tem("direitos", "sucata", "alienacao", "nao-localizado").length ? ` Atenção: ${lista(tem("direitos", "sucata", "alienacao", "nao-localizado"))}.` : ""
      }`,
      link: lote.editalUrl ?? undefined,
    };
  } else {
    out["edital-lido"] = {
      status: "voce",
      texto: lote.editalUrl
        ? "O PDF do edital ainda não foi lido (ou é imagem escaneada). Abra e confira débitos, parcelamento e comissão."
        : "O leiloeiro não publicou o edital em PDF. Peça o edital antes do lance.",
      link: lote.editalUrl ?? undefined,
    };
  }

  // 3. IPVA
  if (!d.ficam) {
    out.ipva = {
      status: "ok",
      texto: `IPVA e licenciamento anteriores saem do preço${d.valor != null ? ` (citados ${reais(d.valor)})` : ""}, ${
        d.fonte === "lei" ? "pela regra legal" : "como diz o edital"
      }. Consultar a SEFAZ não muda o seu custo.`,
    };
  } else {
    out.ipva = {
      status: "voce",
      texto: `Ficam com você${d.valor != null ? `: o edital cita ${reais(d.valor)}, já somado no custo` : " e o edital não diz quanto"}. Confirme o valor atual pelo RENAVAM ${lote.renavam ?? "do edital"} (a SEFAZ pede captcha, não dá para consultar sozinho).`,
      link: CHECKLIST[2].link,
    };
  }

  // 4. Multas e restrições
  const restr = tem("alienacao", "restricao", "adulteracao", "sinistro");
  out["multas-restricoes"] = restr.length
    ? { status: "problema", texto: `O texto do lote/edital cita: ${lista(restr)}.`, link: CHECKLIST[3].link }
    : {
        status: "voce",
        texto: `Edital e descrição não citam alienação, furto ou sinistro (o bloqueio RENAJUD do próprio processo é normal e o juiz retira). ${
          d.ficam ? "Multas ficam com você." : "Multas anteriores não ficam com você."
        } A consulta no Detran pede login gov.br: confira pela placa ${lote.placa ?? "do edital"}.`,
        link: CHECKLIST[3].link,
      };

  // 5. Processo
  const doProc = riscos.filter((r) => r.fonte === "processo");
  const graves = doProc.filter((r) => r.nivel === "critico" || r.nivel === "alto");
  if (processo?.status === "ok") {
    const ult = processo.movimentacoes[0];
    out["processo-lido"] = graves.length
      ? { status: "problema", texto: `Lido no e-SAJ: ${lista(graves)}.` }
      : {
          status: "ok",
          texto: `Lido no e-SAJ (${processo.movimentacoes.length} movimentações${ult ? `; última ${ult.data}: ${ult.titulo}` : ""}). Sem acordo, recurso ou suspensão do leilão.`,
        };
  } else {
    out["processo-lido"] = {
      status: "voce",
      texto: doProc[0]?.detalhe ?? "Processo ainda não consultado.",
    };
  }

  // 6. Visita
  const nFotos = lote.fotos?.length ?? 0;
  out.visita = {
    status: "voce",
    texto: `Só pessoalmente.${nFotos ? ` ${nFotos} foto(s) publicada(s).` : " O leiloeiro não publicou fotos."}${
      tem("sem-visitacao").length ? " O edital diz que não há visitação." : ""
    }${lote.localGuarda ? ` Local: ${lote.localGuarda}.` : ""}`,
  };

  // 7. Dinheiro
  const precisa = v.parcelamento
    ? v.parcelamento.aceita === false
      ? (v.lanceBase ?? 0) + (v.comissao ?? 0)
      : v.parcelamento.desembolsoInicial
    : null;
  if (precisa == null) {
    out.dinheiro = { status: "voce", texto: "Sem lance mínimo não dá para calcular quanto separar." };
  } else if (cfg.entradaDisponivel > 0) {
    out.dinheiro = {
      status: precisa <= cfg.entradaDisponivel ? "ok" : "problema",
      texto: `Precisa de ${reais(precisa)} no dia (${v.parcelamento?.aceita === false ? "à vista + comissão" : "entrada + comissão"}); você tem ${reais(cfg.entradaDisponivel)}.`,
    };
  } else {
    out.dinheiro = {
      status: "voce",
      texto: `Precisa de ${reais(precisa)} no dia (${v.parcelamento?.aceita === false ? "à vista + comissão" : "entrada + comissão"}). Informe em Configurações quanto você tem e o sistema confere.`,
    };
  }
  return out;
}
