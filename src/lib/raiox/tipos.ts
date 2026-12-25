import type { InfoDebitos } from "./debitos";
import type { EntradaLance } from "./lance";
import type { AjustesLote, Movimentacao } from "@/lib/db/schema";

/** Configuração pessoal usada nos cálculos. Tudo editável na tela de configurações. */
export type Config = {
  /** Comissão do leiloeiro (%). No TJSP o padrão é 5% sobre o lance. */
  comissaoPct: number;
  /** Transferência no Detran-SP + vistoria (estimativa, R$). */
  custoTransferencia: number;
  /** Remoção / guincho do pátio (estimativa, R$). */
  custoRemocao: number;
  /** Preparação para revenda: limpeza, pequenos reparos (R$). */
  custoPreparacao: number;
  /** Por quanto da FIPE dá para revender um carro de leilão (%). */
  vendaPctFipe: number;
  /** Judicial: lucro mínimo na revenda, sobre tudo o que você gastar (%). Cada risco alto soma 5 pontos. */
  lucroMinimoPct: number;
  /** Desconto mínimo sobre a FIPE para recomendar (%). */
  descontoMinimoPct: number;
  /**
   * Lote em 1ª praça e com FIPE aparece no radar com pelo menos este desconto
   * sobre a FIPE, já com custos (%). 2ª praça e praça única aparecem sempre.
   */
  desconto1aPracaPct: number;
  /** Entrada mínima do art. 895 do CPC (%). */
  entradaPct: number;
  /** Número de parcelas do art. 895 (até 30). */
  parcelas: number;
  /** Banco/frota: taxas de pátio e documentação quando o site não informa (R$). */
  extraTaxas: number;
  /** Banco/frota: reserva para reparos (R$). */
  extraReparos: number;
  /** Banco/frota: frete de carro guardado em outro estado (R$). */
  extraFrete: number;
  /** Banco/frota: custo total máximo para revender (% da FIPE). */
  extraLimiteRevendaPct: number;
  /** Banco/frota: custo total máximo para uso próprio (% da FIPE). */
  extraLimiteUsoPct: number;
  /** Venda direta: custo total máximo para revender (% da FIPE). */
  diretaLimiteRevendaPct: number;
  /** Venda direta: custo total máximo para uso próprio (% da FIPE). */
  diretaLimiteUsoPct: number;
  /** Quanto você pode gastar no total (R$). 0 = sem limite. */
  orcamentoMaximo: number;
  /** Quanto você tem para a entrada (R$). 0 = sem limite. */
  entradaDisponivel: number;
};

export const CONFIG_PADRAO: Config = {
  comissaoPct: 5,
  custoTransferencia: 450,
  custoRemocao: 400,
  custoPreparacao: 1000,
  vendaPctFipe: 85,
  lucroMinimoPct: 15,
  descontoMinimoPct: 20,
  desconto1aPracaPct: 30,
  entradaPct: 25,
  parcelas: 30,
  extraTaxas: 2000,
  extraReparos: 2500,
  extraFrete: 1500,
  extraLimiteRevendaPct: 65,
  extraLimiteUsoPct: 80,
  // Sem marca de leilão o carro vale mais na revenda, então dá para pagar um pouco mais.
  diretaLimiteRevendaPct: 75,
  diretaLimiteUsoPct: 90,
  orcamentoMaximo: 0,
  entradaDisponivel: 0,
};

/** O mínimo do lote que o raio-X precisa. Bate com a tabela `lotes`. */
export type LoteRaioX = {
  /** judicial (padrão) | extrajudicial | direta */
  tipo?: string | null;
  /** De onde veio; na venda direta, diz o canal e as regras dele. */
  fonte?: string | null;
  /** Venda direta: cpf | cnpj | vazio (não informado). */
  comprador?: string | null;
  /** Extrajudicial: taxas fixas informadas pelo site (R$). */
  taxas?: number | null;
  titulo: string;
  descricao?: string | null;
  textoEdital?: string | null;
  cidade?: string | null;
  uf?: string | null;
  anoModelo?: number | null;
  anoFabricacao?: number | null;
  avaliacao?: number | null;
  data1aPraca?: Date | null;
  lanceMinimo1a?: number | null;
  data2aPraca?: Date | null;
  lanceMinimo2a?: number | null;
  lanceAtual?: number | null;
  comissaoPct?: number | null;
  aceitaParcelamento?: boolean | null;
  fipeValor?: number | null;
  /** FIPE achada pelo sistema: faixa das versões que servem para o que o lote diz. */
  fipeAuto?: boolean | null;
  fipeMinimo?: number | null;
  fipeMaximo?: number | null;
  processo?: string | null;
  /** Fotos publicadas pelo leiloeiro (lista vazia = nenhuma). */
  fotos?: { url: string }[] | null;
  ajustes?: AjustesLote | null;
};

export type ProcessoRaioX = {
  status: string;
  situacao?: string | null;
  classe?: string | null;
  movimentacoes: Movimentacao[];
};

export type Nivel = "critico" | "alto" | "medio" | "info";

export type Risco = {
  id: string;
  nivel: Nivel;
  titulo: string;
  detalhe: string;
  fonte: "lote" | "edital" | "processo" | "valores";
  /** A consequência em poucas palavras, para ler de relance no card. */
  curto?: string;
  /** Trecho do texto que disparou o alerta. */
  trecho?: string;
};

export type Custo = {
  nome: string;
  valor: number;
  estimado: boolean;
  /** Os que a pessoa pode ajustar na conta do lance. */
  chave?: "comissao" | "remocao" | "consertos" | "debitos";
};

/** "unica": praça única, ou o leiloeiro não mostra se já houve uma 1ª. */
export type Praca = "1a" | "2a" | "unica" | "encerrado" | "indefinida";

export type Valores = {
  /** Banco/frota e venda direta: até quanto pagar para o custo total caber no limite (null no judicial ou sem FIPE). */
  limites: { revenda: number; uso: number; pctFipe: number | null; pctRevenda: number; pctUso: number } | null;
  praca: Praca;
  /** Lance usado nas contas e de onde ele veio. */
  lanceBase: number | null;
  origemLance: string;
  lanceMinimoVigente: number | null;
  comissao: number | null;
  custos: Custo[];
  custoTotal: number | null;
  descontoFipePct: number | null;
  economia: number | null;
  pctAvaliacao: number | null;
  /** Débitos ficam com quem arremata? (edital, ou regra legal quando o edital cala) */
  debitosFicam: boolean;
  debitos: InfoDebitos;
  parcelamento: {
    aceita: boolean | null;
    entrada: number;
    parcela: number;
    parcelas: number;
    /** Valor à vista na arrematação: entrada + comissão. */
    desembolsoInicial: number;
  } | null;
  revenda: {
    vendaEstimada: number;
    lucro: number;
    margemPct: number;
  } | null;
};

export type Veredito = "recomendado" | "atencao" | "nao_recomendado";

/** Até quanto dar de lance (ou pagar, na venda direta), e os números que formam a conta. */
export type Teto = {
  entrada: EntradaLance;
  /** null = falta a FIPE ou a venda estimada. 0 = não compensa. */
  revenda: number | null;
  /** null = falta a FIPE. 0 = não compensa. */
  uso: number | null;
};

export type RaioX = {
  valores: Valores;
  teto: Teto;
  riscos: Risco[];
  veredito: Veredito;
  resumo: string;
  /** 0 a 100, para ordenar oportunidades. */
  nota: number;
};
