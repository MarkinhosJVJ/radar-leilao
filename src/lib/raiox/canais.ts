/**
 * Canais de venda direta: carro de banco ou de frota vendido sem leilão.
 * As regras abaixo foram lidas nos termos de cada site em 25/12/2026.
 */
export type Canal = {
  slug: string;
  nome: string;
  site: string;
  cadastro: string;
  /** Percentual somado ao preço (0 = o canal não cobra). */
  comissaoPct: number;
  /** Valor fixo que pode ser cobrado além do preço. */
  taxa: { nome: string; valor: number };
  /** O que vale para todo carro do canal. */
  regras: { id: string; nivel: "medio" | "info"; titulo: string; curto: string; detalhe: string }[];
};

export const GUARI: Canal = {
  slug: "guari",
  nome: "Guari Veículos",
  site: "https://www.guariveiculos.com.br",
  cadastro: "https://www.guariveiculos.com.br/cadastro",
  comissaoPct: 0,
  taxa: { nome: "Multas antigas que podem ficar com você (até)", valor: 800 },
  regras: [
    {
      id: "multa-desistencia",
      nivel: "info",
      titulo: "Ganhou, tem que pagar em 24 horas",
      curto: "desistir custa 20% do valor",
      detalhe: "O pagamento é à vista, por Pix ou TED da sua própria conta, em até 24 horas. Quem ganha e não paga deve multa de 20% da proposta.",
    },
    {
      id: "sem-garantia",
      nivel: "info",
      titulo: "Vendido sem garantia",
      curto: "agende a visita antes da oferta",
      detalhe: "O carro é vendido no estado em que está, sem garantia e sem devolução. Multas antigas até R$ 800 (Banco Safra) ou R$ 500 (outros) ficam com você. Retire em até 72 horas; depois custa R$ 50 por dia.",
    },
  ],
};

export const LOOP: Canal = {
  slug: "loop-revenda",
  nome: "Loop Revenda",
  site: "https://looprevenda.com.br",
  cadastro: "https://looprevenda.com.br",
  comissaoPct: 5,
  taxa: { nome: "Taxa administrativa da Loop (confirme se cobram)", valor: 1900 },
  regras: [
    {
      id: "taxas-a-confirmar",
      nivel: "medio",
      titulo: "Taxas da Loop a confirmar",
      curto: "a conta já soma 5% + R$ 1.900",
      detalhe: "A página de ajuda diz que não há taxas, mas os termos de uso falam em 5% mais R$ 1.900. O Radar soma as duas por segurança: se a Loop confirmar que não cobra, o carro sai mais barato que o mostrado.",
    },
    {
      id: "multa-desistencia",
      nivel: "info",
      titulo: "Oferta enviada não pode ser cancelada",
      curto: "pague em até 3 dias úteis",
      detalhe: "Toda oferta vale como proposta de compra. O pagamento é à vista, por Pix ou TED, em até 3 dias úteis. O documento sai em média 30 dias úteis depois da retirada, e IPVA e licenciamento do ano costumam ficar com você. Multas antigas dependem do vendedor: em alguns bancos, até R$ 500 ficam com você.",
    },
  ],
};

export const CANAIS: Canal[] = [GUARI, LOOP];
export const canalDe = (slug: string | null | undefined) => CANAIS.find((c) => c.slug === slug);

/** Venda sem processo judicial: leilão de banco/frota ou venda direta. */
export const foraDoJudicial = (tipo: string | null | undefined) => tipo === "extrajudicial" || tipo === "direta";
