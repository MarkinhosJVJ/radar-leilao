import { canalDe, foraDoJudicial } from "./canais";
import { normalizar, trecho } from "./texto";
import type { Config, LoteRaioX, Nivel, ProcessoRaioX, Risco, Valores } from "./tipos";

type Regra = {
  id: string;
  nivel: Nivel;
  titulo: string;
  detalhe: string;
  /** Consequência em poucas palavras (card). */
  curto?: string;
  padrao: RegExp;
  /** Formas que só contam no título e na descrição do lote: o edital pode estar falando de outro lote do mesmo leilão. */
  padraoLote?: RegExp;
  /** Padrão que, se presente, anula a regra (ex.: "não é sucata"). */
  excecao?: RegExp;
};

/** Regras aplicadas à descrição do lote e ao texto do edital (já sem acentos). */
export const REGRAS_LOTE: Regra[] = [
  {
    id: "direitos",
    nivel: "critico",
    titulo: "Leilão só dos direitos sobre o veículo",
    curto: "você compra a dívida, não o carro livre",
    detalhe:
      "O lote vende os direitos do devedor (ex.: carro financiado), não o carro livre. Você pode ter que quitar o financiamento para ficar com ele.",
    padrao: /direitos? (do executado|do devedor|aquisitivos?|que o executado|sobre (o |a )?(veiculo|carro|automovel|caminhonete|bem)|decorrentes)/,
    // Só no plural, para não pegar "lado direito do veículo".
    padraoLote: /\bdireitos (de aquisicao|(do |da )?(devedora? )?fiduciantes?|(do |da |de )?(o |a |um |uma )?(veiculo|carro|automovel|caminhonete|motocicleta)\b)/,
    excecao: /direitos? \(?quitad/,
  },
  {
    id: "direitos-quitados",
    nivel: "alto",
    titulo: "Direitos quitados sobre o veículo",
    curto: "pode seguir em nome do banco",
    detalhe:
      "O lote vende direitos de um financiamento que consta como quitado. O carro ainda pode estar em nome do banco: confirme a baixa do gravame e a transferência antes do lance.",
    padrao: /direitos? \(?quitad\w*\)? (do|sobre)/,
  },
  {
    id: "alienacao",
    nivel: "alto",
    titulo: "Alienação fiduciária / financiamento",
    curto: "pode haver saldo de financiamento",
    detalhe:
      "Há registro de alienação fiduciária ou financiamento. Confirme no edital se o credor foi intimado e quem quita o saldo.",
    padrao: /alienacao fiduciaria|alienado fiduciariamente|gravame|arrendamento mercantil|leasing/,
  },
  {
    id: "sucata",
    nivel: "critico",
    titulo: "Sucata ou baixa permanente",
    curto: "não volta a rodar",
    detalhe: "Veículo vendido como sucata ou com baixa: não volta a circular.",
    padrao: /\bsucata\b|baixa permanente|baixado definitivamente|sem direito a documentacao|nao documentavel/,
    excecao: /nao (e|se trata de) sucata/,
  },
  {
    id: "sinistro",
    nivel: "alto",
    titulo: "Histórico de sinistro",
    curto: "desvaloriza na revenda",
    detalhe: "Menção a sinistro, média ou grande monta. Desvaloriza na revenda e pode ter restrição.",
    padrao: /sinistr|media monta|grande monta|perda total|recuperado de (furto|roubo)|indenizado/,
  },
  {
    id: "adulteracao",
    nivel: "critico",
    titulo: "Chassi ou motor com suspeita de adulteração",
    curto: "não licencia até regularizar",
    detalhe: "Remarcação ou adulteração impede o licenciamento até regularização.",
    padrao: /(chassi|motor)[^.]{0,30}(remarcad|adulterad|suprimid|ilegivel|divergen)/,
  },
  {
    id: "nao-localizado",
    nivel: "critico",
    titulo: "Veículo não localizado ou não removido",
    curto: "risco de pagar e não levar",
    detalhe: "O bem pode não estar disponível para entrega. Risco de pagar e não receber o carro.",
    padrao: /(veiculo|bem) nao (localizado|encontrado|removido)|nao foi (localizado|removido)|paradeiro desconhecido/,
  },
  {
    id: "com-executado",
    nivel: "alto",
    titulo: "Carro em poder do devedor",
    curto: "entrega depende de ordem judicial",
    detalhe:
      "O carro está com o executado (depositário), não em pátio. A entrega depende de ordem judicial e pode demorar.",
    padrao: /em poder do (executado|devedor|depositario)|depositario[^.]{0,40}(executado|devedor)|executado[^.]{0,30}(fiel )?depositario/,
  },
  {
    id: "mecanica",
    nivel: "alto",
    titulo: "Problema mecânico grave",
    curto: "motor não funciona",
    detalhe: "Menção a motor fundido, sem motor ou que não funciona.",
    padrao: /sem motor|motor (fundido|travado|batido)|nao (funciona|liga|da partida)|desmontad|sem cambio|para reparo/,
  },
  {
    id: "avarias",
    nivel: "medio",
    titulo: "Avarias declaradas",
    curto: "precisa de reparo",
    detalhe: "O lote menciona avarias, amassados ou peças faltando. Veja as fotos e, se der, visite.",
    padrao: /avariad|amassad|faltando pecas|sem pecas|pecas faltantes|batid[oa]|danificad|quebrad/,
  },
  {
    id: "sem-chave",
    nivel: "medio",
    titulo: "Sem chave",
    curto: "some o custo de uma chave",
    detalhe: "Chave não acompanha o veículo. Some o custo de uma chave codificada.",
    padrao: /sem (a )?chaves?|chaves? nao (localizada|encontrada|acompanha)/,
  },
  {
    id: "sem-documento",
    nivel: "alto",
    titulo: "Sem documento (CRV/CRLV)",
    curto: "transferência depende do juiz",
    detalhe: "Documento não acompanha. A transferência depende de ofício do juízo.",
    padrao: /sem (o )?(documento|crv|crlv|dut)|documento nao (localizado|acompanha)/,
  },
  {
    id: "sem-visitacao",
    nivel: "medio",
    titulo: "Sem visitação",
    curto: "não dá para ver antes",
    detalhe: "Não é possível ver o carro antes do lance.",
    padrao: /(nao (sera|e) (permitida|possivel) (a )?visita|sem visitacao|visitacao nao (permitida|autorizada))/,
  },
  {
    id: "restricao",
    nivel: "info",
    titulo: "Restrições judiciais (RENAJUD)",
    curto: "baixada pelo juiz após a venda",
    detalhe:
      "Há bloqueios judiciais registrados. Normalmente o juízo manda baixar após a arrematação, mas confirme no edital.",
    padrao: /renajud|restricao (judicial|administrativa)|bloqueio judicial|restricoes/,
  },
  {
    id: "estado",
    nivel: "info",
    titulo: "Vendido no estado em que se encontra",
    curto: "sem garantia",
    detalhe: "Sem garantia de funcionamento. Padrão em leilão, mas pese a falta de vistoria.",
    padrao: /no estado (em )?que se encontra/,
  },
];

/** Regras aplicadas às movimentações do processo no e-SAJ. */
export const REGRAS_PROCESSO: Regra[] = [
  {
    id: "leilao-suspenso",
    nivel: "critico",
    titulo: "Leilão suspenso ou cancelado no processo",
    curto: "o leilão pode não acontecer",
    detalhe: "Há decisão suspendendo ou cancelando a hasta. Confirme antes de qualquer lance.",
    padrao:
      /(suspend|suspens|cancel|sust)\w*[^.]{0,40}(leilao|hasta|praca|alienacao)|(leilao|hasta|praca)[^.]{0,30}(suspens|cancelad|sustad)/,
  },
  {
    id: "acordo",
    nivel: "alto",
    titulo: "Acordo, pagamento ou extinção da execução",
    curto: "o leilão pode ser cancelado",
    detalhe: "Se a dívida foi paga ou houve acordo, o leilão pode ser cancelado mesmo depois do lance.",
    padrao:
      /homolog\w* (o )?acordo|acordo (entre as partes|celebrado|homologado)|remicao|extincao da execucao|extingo|julgo extint|satisfacao da obrigacao|pagamento integral/,
  },
  {
    id: "embargos-terceiro",
    nivel: "alto",
    titulo: "Embargos de terceiro",
    curto: "a venda pode ser desfeita",
    detalhe: "Alguém de fora do processo diz ser dono do bem. A arrematação pode ser desfeita.",
    padrao: /embargos de terceiro/,
  },
  {
    id: "efeito-suspensivo",
    nivel: "alto",
    titulo: "Recurso com efeito suspensivo",
    curto: "a execução pode parar",
    detalhe: "Há pedido ou decisão de efeito suspensivo. A execução pode parar.",
    padrao: /efeito suspensivo/,
  },
  {
    id: "falencia",
    nivel: "alto",
    titulo: "Falência ou recuperação judicial do devedor",
    curto: "a venda pode ser suspensa",
    detalhe: "Bens do devedor podem ser atraídos para o juízo universal e a venda, suspensa.",
    padrao: /recuperacao judicial|falencia|juizo universal/,
  },
  {
    id: "agravo",
    nivel: "medio",
    titulo: "Agravo de instrumento",
    curto: "recurso pode mudar o leilão",
    detalhe: "Há recurso em andamento contra decisão do processo. Veja se discute a penhora ou o leilão.",
    padrao: /agravo de instrumento/,
  },
  {
    id: "impugnacao",
    nivel: "medio",
    titulo: "Impugnação ou nulidade discutida",
    curto: "a venda é contestada",
    detalhe: "Há impugnação à penhora, avaliação ou arrematação.",
    padrao: /impugnacao|nulidade|excecao de pre-?executividade/,
  },
];

/** Termos logo antes do achado que o anulam: "não apresentou impugnação", "sem sinistro". */
const NEGACAO = /(nao (apresent\w*|houve|ha|consta\w*|opos|ofereceu|interpos)|sem|inexist\w*( de)?|ausencia de|nenhum\w*|decorrido o prazo (para|sem))\s+(\w+\s+){0,2}$/;

function aplicar(regras: Regra[], texto: string, fonte: Risco["fonte"]): Risco[] {
  const out: Risco[] = [];
  for (const r of regras) {
    if (r.excecao && r.excecao.test(texto)) continue;
    const re = new RegExp(fonte === "lote" && r.padraoLote ? `${r.padrao.source}|${r.padraoLote.source}` : r.padrao.source, "g");
    for (const m of texto.matchAll(re)) {
      const antes = texto.slice(Math.max(0, m.index - 45), m.index);
      // Regras que já começam com "sem"/"não" (ex.: "sem chave") não passam pela negação.
      if (!/^(sem|nao)\b/.test(m[0]) && NEGACAO.test(antes)) continue;
      out.push({ id: r.id, nivel: r.nivel, titulo: r.titulo, detalhe: r.detalhe, curto: r.curto, fonte, trecho: trecho(texto, m.index) });
      break;
    }
  }
  return out;
}

const DIA = 86_400_000;

export function riscosDoLote(lote: LoteRaioX): Risco[] {
  const desc = normalizar(lote.descricao);
  const edital = normalizar(lote.textoEdital);
  const doLote = aplicar(REGRAS_LOTE, [normalizar(lote.titulo), desc].join(" . "), "lote");
  const ids = new Set(doLote.map((r) => r.id));
  const doEdital = aplicar(REGRAS_LOTE, edital, "edital").filter((r) => !ids.has(r.id));
  const out = [...doLote, ...doEdital];
  if (foraDoJudicial(lote.tipo)) {
    // Os textos padrão falam de juiz e processo; aqui não há nenhum dos dois.
    for (const r of out) {
      if (r.id === "sem-documento") Object.assign(r, { curto: "confirme quem regulariza", detalhe: "Documento não acompanha. Confirme com o leiloeiro quem emite e quem paga a regularização." });
      if (r.id === "restricao") Object.assign(r, { nivel: "alto", titulo: "Restrição citada no lote", curto: "confirme a baixa antes do lance", detalhe: "O texto cita restrição ou bloqueio. Fora do processo judicial não há juiz para baixar: exija a baixa do vendedor." });
    }
    if (/alagament|alagad|enchente/.test(desc)) {
      out.push({
        id: "alagado",
        nivel: "critico",
        titulo: "Carro de alagamento",
        curto: "defeitos elétricos aparecem depois",
        detalhe: "O lote diz que o carro passou por alagamento. Costuma dar defeito elétrico e de motor por muito tempo e vale bem menos na revenda.",
        fonte: "lote",
      });
    }
    if (/(motor|cambio): ?(ausente|depenad)/.test(desc)) {
      out.push({
        id: "depenado",
        nivel: "critico",
        titulo: "Motor ou câmbio depenado ou ausente",
        curto: "conserto pode custar mais que o carro",
        detalhe: "O lote diz que faltam o motor, o câmbio ou partes deles. A reserva para reparos do cálculo não cobre isso.",
        fonte: "lote",
      });
    }
    if (!ids.has("mecanica") && /motor:? (nao testado|avariad)|sem carga de bateria/.test(desc)) {
      out.push({
        id: "motor-nao-testado",
        nivel: "alto",
        titulo: "Motor avariado ou não testado",
        curto: "o reparo pode passar da reserva",
        detalhe: "O leiloeiro não garante que o motor funciona. A reserva para reparos do cálculo pode não bastar: visite antes.",
        fonte: "lote",
      });
    }
  }
  if (lote.fotos && lote.fotos.length === 0) {
    out.push({
      id: "sem-fotos",
      nivel: "medio",
      titulo: "Sem fotos do carro",
      curto: lote.tipo === "direta" ? "só faça oferta depois de ver" : "só dê lance depois de ver",
      detalhe:
        lote.tipo === "direta" ? "O Radar não recebeu fotos. Abra o anúncio e veja as fotos no site antes da oferta." : "O leiloeiro não publicou fotos (comum quando o carro fica com o depositário). Agende a visitação ou peça fotos ao leiloeiro antes do lance.",
      fonte: "lote",
    });
  }
  return out;
}

export function riscosDoProcesso(proc: ProcessoRaioX | null, temNumero: boolean, agora: Date): Risco[] {
  if (!temNumero) {
    return [
      {
        id: "sem-processo",
        nivel: "alto",
        titulo: "Número do processo não informado",
        curto: "não dá para conferir o andamento",
        detalhe: "Sem o número não dá para conferir o andamento. Todo leilão judicial oficial informa o processo.",
        fonte: "processo",
      },
    ];
  }
  if (!proc) {
    return [
      {
        id: "processo-pendente",
        nivel: "medio",
        titulo: "Processo ainda não consultado",
        curto: "andamento ainda não lido",
        detalhe: "Clique em \"Atualizar processo\" para buscar o andamento no e-SAJ.",
        fonte: "processo",
      },
    ];
  }
  if (proc.status !== "ok") {
    const msg: Record<string, string> = {
      nao_encontrado: "O número não foi encontrado no e-SAJ do TJSP. Pode ser de outro tribunal ou estar digitado errado.",
      segredo: "Processo em segredo de justiça: o andamento não é público.",
      eproc: "Processo tramita no eproc do TJSP, que ainda não é consultado automaticamente. Confira no site do eproc.",
      erro: "Não foi possível consultar o e-SAJ agora. Tente atualizar mais tarde.",
    };
    return [
      {
        id: `processo-${proc.status}`,
        nivel: proc.status === "nao_encontrado" ? "alto" : "medio",
        titulo: "Andamento do processo não verificado",
        curto: "andamento não confirmado",
        detalhe: msg[proc.status] ?? msg.erro,
        fonte: "processo",
      },
    ];
  }

  const out: Risco[] = [];
  // Só olhamos os últimos 2 anos de movimentação: o que é antigo costuma já estar resolvido.
  const recentes = proc.movimentacoes.filter((m) => {
    const d = parseDataBR(m.data);
    return !d || agora.getTime() - d.getTime() < 730 * DIA;
  });
  const texto = normalizar(recentes.map((m) => `${m.titulo}. ${m.texto ?? ""}`).join(" | "));
  out.push(...aplicar(REGRAS_PROCESSO, texto, "processo"));

  const sit = normalizar(proc.situacao);
  const migrou = /migrado para o eproc( em ([\d/]+))?/.exec(sit);
  if (migrou) {
    out.push({
      id: "processo-migrado",
      nivel: "medio",
      titulo: "Processo mudou para o eproc",
      curto: migrou[2] ? `sem notícias aqui desde ${migrou[2]}` : "andamento novo não é lido aqui",
      detalhe:
        "O TJSP passou este processo para o eproc, o sistema novo. O que aconteceu depois da mudança não aparece aqui: consulte o número no site do eproc antes do lance.",
      fonte: "processo",
    });
  } else if (/cancelad/.test(sit)) {
    out.push({
      id: "processo-cancelado",
      nivel: "alto",
      titulo: "Processo aparece como cancelado",
      curto: "confirme se o leilão vale",
      detalhe: "O e-SAJ marca este número como cancelado e não achei o motivo nas movimentações. Pergunte ao leiloeiro antes do lance.",
      fonte: "processo",
    });
  }
  if (/suspens|extint|arquivad|baixad/.test(sit)) {
    out.push({
      id: "situacao",
      nivel: "critico",
      titulo: `Processo ${proc.situacao}`,
      curto: "a execução não está ativa",
      detalhe: "A situação do processo no e-SAJ indica que a execução não está ativa.",
      fonte: "processo",
    });
  }

  const ultima = proc.movimentacoes.map((m) => parseDataBR(m.data)).find(Boolean);
  if (ultima && agora.getTime() - ultima.getTime() > 180 * DIA) {
    out.push({
      id: "parado",
      nivel: "info",
      titulo: "Processo parado há mais de 6 meses",
      curto: "liberação do carro pode demorar",
      detalhe: "Processos lentos tendem a demorar mais para liberar o carro depois do arremate.",
      fonte: "processo",
    });
  }
  return out;
}

export function riscosDeValores(lote: LoteRaioX, v: Valores, cfg: Config, agora: Date): Risco[] {
  const out: Risco[] = [];
  const direta = lote.tipo === "direta";
  const extra = foraDoJudicial(lote.tipo);
  if (direta) out.push(...riscosDaVendaDireta(lote));
  if (!lote.fipeValor) {
    out.push({
      id: "sem-fipe",
      nivel: "medio",
      titulo: "Sem referência FIPE",
      curto: "não dá para medir o desconto",
      detalhe: "Sem a FIPE não dá para medir o desconto. Vincule o modelo na tabela FIPE.",
      fonte: "valores",
    });
  } else {
    out.push(...riscosDaFipe(lote, v, cfg));
  }
  if (lote.fipeValor && extra) {
    const pct = v.limites?.pctFipe;
    if (pct != null && pct > v.limites!.pctUso) {
      out.push({
        id: "acima-limite",
        nivel: "critico",
        titulo: `Custo passa de ${v.limites!.pctUso}% da FIPE`,
        curto: `já está em ${Math.round(pct)}%`,
        detalhe: "Com taxas e reparos, não compensa nem para uso próprio.",
        fonte: "valores",
      });
    } else if (pct != null && pct > v.limites!.pctRevenda) {
      out.push({
        id: "so-uso",
        nivel: "medio",
        titulo: "Só compensa para uso próprio",
        curto: `custo em ${Math.round(pct)}% da FIPE`,
        detalhe: `Para revender, o custo total deveria ficar em até ${v.limites!.pctRevenda}% da FIPE.`,
        fonte: "valores",
      });
    }
  } else if (lote.fipeValor && v.descontoFipePct != null) {
    if (v.descontoFipePct < 0) {
      out.push({
        id: "acima-fipe",
        nivel: "alto",
        titulo: "Custo total acima da FIPE",
        curto: "sai mais caro que na loja",
        detalhe: "Somando lance, comissão e custos, sai mais caro que um carro de loja.",
        fonte: "valores",
      });
    } else if (v.descontoFipePct < cfg.descontoMinimoPct) {
      out.push({
        id: "desconto-baixo",
        nivel: "medio",
        titulo: `Desconto abaixo de ${cfg.descontoMinimoPct}%`,
        curto: "desconto pequeno para o risco",
        detalhe: "Com os riscos de leilão, o desconto não compensa tanto.",
        fonte: "valores",
      });
    }
  }
  if (v.lanceBase == null) {
    out.push({
      id: "sem-lance",
      nivel: "medio",
      titulo: "Lance mínimo não informado",
      curto: "custo não calculado",
      detalhe: extra ? "O site não informou o lance inicial." : `Informe o lance mínimo${v.praca === "1a" ? " da 1ª praça" : v.praca === "2a" ? " da 2ª praça" : ""} para calcular o custo.`,
      fonte: "valores",
    });
  }
  if (!extra && v.praca !== "1a" && lote.avaliacao && lote.lanceMinimo2a && lote.lanceMinimo2a < lote.avaliacao * 0.5) {
    out.push({
      id: "preco-vil",
      nivel: "medio",
      titulo: "Lance mínimo abaixo de 50% da avaliação",
      curto: "a venda pode ser contestada",
      detalhe:
        "Abaixo de 50% é considerado preço vil (art. 891 do CPC), salvo se o juiz fixou outro mínimo. A arrematação pode ser contestada.",
      fonte: "valores",
    });
  }
  if (!direta || v.debitos.fonte === "voce") out.push(riscoDebitos(v, extra));
  if (v.praca === "encerrado") {
    out.push({
      id: "encerrado",
      nivel: "info",
      titulo: direta ? "Oferta encerrada" : "Leilão encerrado",
      curto: "já passou",
      detalhe: direta ? "O prazo de ofertas já passou." : extra ? "A data do leilão já passou." : "A data do leilão já passou.",
      fonte: "valores",
    });
  } else if (v.praca === "1a") {
    out.push({
      id: "primeira-praca",
      nivel: "info",
      titulo: "Ainda em 1ª praça",
      curto: "se ninguém der lance, vai para a 2ª",
      detalhe: `Preço e data mostrados são os da 1ª praça. Se ninguém der lance, o carro volta na 2ª${lote.data2aPraca ? `, em ${lote.data2aPraca.toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" })}` : ""}${lote.lanceMinimo2a ? `, com mínimo de ${lote.lanceMinimo2a.toLocaleString("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: 0 })}` : ", com lance mínimo menor"}. Aí o Radar passa a usar os dados da 2ª.`,
      fonte: "valores",
    });
  }
  if (cfg.orcamentoMaximo && v.custoTotal && v.custoTotal > cfg.orcamentoMaximo) {
    out.push({
      id: "orcamento",
      nivel: "info",
      titulo: "Acima do seu orçamento",
      curto: "passa do seu limite",
      detalhe: `Custo total maior que o seu limite de ${cfg.orcamentoMaximo.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}.`,
      fonte: "valores",
    });
  }
  if (cfg.entradaDisponivel && v.parcelamento && v.parcelamento.desembolsoInicial > cfg.entradaDisponivel) {
    out.push({
      id: "entrada",
      nivel: "info",
      titulo: "Entrada maior que o disponível",
      curto: "entrada passa do que você separou",
      detalhe: "Entrada de 25% + comissão passa do que você separou para a entrada.",
      fonte: "valores",
    });
  }
  if (v.parcelamento?.aceita === false) {
    out.push({
      id: "a-vista",
      nivel: "info",
      titulo: "Só à vista",
      curto: "sem parcelamento",
      detalhe: "O edital não aceita parcelamento pelo art. 895.",
      fonte: "edital",
    });
  }
  const ano = lote.anoModelo ?? lote.anoFabricacao;
  if (ano && agora.getFullYear() - ano > 15) {
    out.push({
      id: "antigo",
      nivel: "info",
      titulo: "Veículo com mais de 15 anos",
      curto: "peças e revenda mais difíceis",
      detalhe: "Peças e revenda mais difíceis.",
      fonte: "lote",
    });
  }
  if (lote.uf && lote.uf.toUpperCase() !== "SP") {
    out.push({
      id: "fora-sp",
      nivel: "info",
      titulo: "Carro fora de SP",
      curto: "some transporte e transferência",
      detalhe: "Some transporte e transferência interestadual.",
      fonte: "lote",
    });
  }
  return out;
}

/** Quem pode comprar e as regras do canal. */
function riscosDaVendaDireta(lote: LoteRaioX): Risco[] {
  const canal = canalDe(lote.fonte);
  const out: Risco[] = (canal?.regras ?? []).map((r) => ({ ...r, fonte: "valores" as const }));
  if (/laudo cautelar reprovado/i.test(lote.descricao ?? "")) {
    out.push({
      id: "laudo-reprovado",
      nivel: "alto",
      titulo: "Laudo cautelar reprovado",
      curto: "o próprio site avisa: leia o laudo",
      detalhe: "Reprovação costuma ser batida na estrutura, chassi ou motor com problema. O carro vale menos na revenda e o seguro pode recusar. Abra o laudo antes de qualquer oferta.",
      fonte: "lote",
    });
  }
  if (lote.comprador === "cnpj") {
    out.push({
      id: "so-cnpj",
      nivel: "alto",
      titulo: "Só vende para CNPJ de revenda",
      curto: "com CPF você não consegue comprar",
      detalhe: "O canal só aceita empresa do setor (comércio de veículos usados, CNAE 4511-1/02). MEI não pode ter essa atividade.",
      fonte: "valores",
    });
  } else if (lote.comprador !== "cpf") {
    out.push({
      id: "comprador-a-confirmar",
      nivel: "medio",
      titulo: "Confirme se aceita CPF",
      curto: "alguns eventos são só para revenda",
      detalhe: `${canal?.nome ?? "O canal"} tem eventos abertos a qualquer pessoa e outros só para empresas do setor. Este anúncio não diz de qual é: pergunte antes.`,
      fonte: "valores",
    });
  }
  return out;
}

/** Dá para confiar no valor FIPE usado? */
function riscosDaFipe(lote: LoteRaioX, v: Valores, cfg: Config): Risco[] {
  const fipe = lote.fipeValor!;
  const out: Risco[] = [];
  // A avaliação foi feita por quem viu o carro: muito abaixo da FIPE = carro ruim ou versão errada.
  if (!foraDoJudicial(lote.tipo) && lote.avaliacao && lote.avaliacao < fipe * 0.5) {
    out.push({
      id: "avaliacao-baixa",
      nivel: "alto",
      titulo: "Avaliação muito abaixo da FIPE",
      curto: `${reais(lote.avaliacao)} contra ${reais(fipe)}`,
      detalhe:
        "Quem avaliou o carro para o juiz deu menos da metade da FIPE. Ou o carro está em mau estado, ou a versão da FIPE não é a certa. O desconto mostrado pode não existir: confira a versão e o estado do carro.",
      fonte: "valores",
    });
  }
  const min = lote.fipeMinimo;
  if (lote.fipeAuto && min && lote.fipeMaximo && lote.fipeMaximo > min * 1.15) {
    // Com a versão mais barata, o desconto ainda passa do mínimo?
    const pior = v.custoTotal != null ? ((min - v.custoTotal) / min) * 100 : null;
    const aguenta = pior != null && pior >= cfg.descontoMinimoPct;
    out.push({
      id: aguenta ? "versao-incerta" : "versao-decide",
      nivel: "medio",
      titulo: "Versão do carro não confirmada",
      curto: `FIPE entre ${reais(min)} e ${reais(lote.fipeMaximo)}`,
      detalhe: aguenta
        ? "O lote não diz a versão exata. Mesmo com a versão mais barata o desconto continua bom."
        : "O lote não diz a versão exata e, se for a mais barata, o desconto fica abaixo do seu mínimo. Escolha a versão certa em Valores e datas.",
      fonte: "valores",
    });
  }
  return out;
}

/** Aceita "dd/mm/aaaa" (com ou sem hora). */
export function parseDataBR(s: string | null | undefined): Date | null {
  const m = /(\d{2})\/(\d{2})\/(\d{4})/.exec(s ?? "");
  if (!m) return null;
  return new Date(Number(m[3]), Number(m[2]) - 1, Number(m[1]));
}

const reais = (n: number) => "R$ " + n.toLocaleString("pt-BR", { minimumFractionDigits: 0, maximumFractionDigits: 0 });

/** Débitos: quem paga, quanto e de onde veio a certeza. Sempre aparece no raio-X. */
export function riscoDebitos(v: Valores, extra = false): Risco {
  const d = v.debitos;
  const quanto = d.valor != null ? reais(d.valor) : null;
  const deOnde =
    d.fonte === "voce" ? "você informou" : d.fonte === "sem-info" ? "o lote não informa; fora do judicial, conte com pagar" : d.fonte === "edital" ? "o edital diz" : "regra legal; o edital não trata disso";
  const fonte = d.fonte === "edital" ? ("edital" as const) : ("valores" as const);
  const valores = d.valorTrechos.length ? ` Valores citados: ${d.valorTrechos.join(" ")}` : "";
  if (d.ficam && d.valor === 0) {
    return {
      id: "debitos-arrematante",
      nivel: "info",
      titulo: "Débitos ficam com você, mas nada consta",
      curto: "confirme antes do lance",
      detalhe: `O lote diz que não há débitos em aberto; se aparecer algum, é seu (${deOnde}).`,
      fonte,
      trecho: d.trecho,
    };
  }
  if (d.ficam) {
    return {
      id: "debitos-arrematante",
      nivel: quanto ? "medio" : "alto",
      titulo: quanto ? `Débitos de ${quanto} ficam com você` : "Débitos ficam com você",
      curto: quanto ? `+${quanto} além do lance (já na conta)` : "valor não informado: consulte o Detran",
      detalhe:
        `Quem arremata paga IPVA, licenciamento e multas anteriores (${deOnde}).` +
        (quanto
          ? ` O valor citado já entrou no custo total; ele é da data da consulta e pode ter subido.`
          : " O valor não foi informado: consulte pela placa/Renavam na SEFAZ e no Detran antes do lance.") +
        valores,
      fonte,
      trecho: d.trecho,
    };
  }
  const aviso = d.fonte === "lei" && !d.editalLido ? " O texto do edital ainda não foi lido; se ele disser o contrário, vale o edital." : "";
  return {
    id: "debitos-no-preco",
    nivel: "info",
    titulo: quanto ? `Débitos de ${quanto} ${extra ? "ficam com o vendedor" : "saem do preço, não do seu bolso"}` : extra ? "Débitos ficam com o vendedor" : "Débitos saem do preço, não do seu bolso",
    curto: d.fonte === "lei" ? "regra legal" : extra ? "o lote confirma" : "edital confirma",
    detalhe:
      (d.fonte === "lei"
        ? "O edital não fala de débitos. Pela lei (art. 908, §1º, do CPC e art. 130 do CTN), IPVA, licenciamento e taxas anteriores são pagos com o valor da arrematação; multas de trânsito são do dono anterior."
        : `IPVA e taxas anteriores ${extra ? "ficam com quem vende" : "são pagos com o valor da arrematação"} (${deOnde}).`) +
      (extra ? " Peça o comprovante de quitação antes da transferência." : " Depois de arrematar, peça ao juiz o ofício ao Detran/SEFAZ para baixar os débitos antes da transferência.") +
      aviso +
      valores,
    fonte,
    trecho: d.trecho,
  };
}
