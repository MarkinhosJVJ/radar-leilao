/** A conta do lance máximo. Sem dependências do servidor: a página do carro refaz a mesma conta enquanto a pessoa digita. */

export type EntradaLance = {
  /** Por quanto o carro deve ser vendido. */
  venda: number;
  fipe: number;
  comissaoPct: number;
  remocao: number;
  consertos: number;
  debitos: number;
  /** Transferência, pátio, frete e outras taxas fixas. */
  outros: number;
  /** Quanto você quer ganhar sobre tudo o que gastar (%). */
  lucroPct: number;
  /** Uso próprio: até quanto da FIPE vale gastar no total (%). */
  usoPct: number;
};

export type ContaLance = {
  /** 0 = não compensa por nenhum lance. */
  lance: number;
  /** Tudo o que sai do seu bolso quando o lance é o máximo. */
  gastoMaximo: number;
  gastos: number;
  comissao: number;
  lucro: number;
};

const zero = (n: number) => (Number.isFinite(n) && n > 0 ? n : 0);

function conta(e: EntradaLance, gastoMaximo: number, lucro: number): ContaLance {
  const gastos = zero(e.remocao) + zero(e.consertos) + zero(e.debitos) + zero(e.outros);
  const lance = Math.max(0, Math.floor((gastoMaximo - gastos) / (1 + zero(e.comissaoPct) / 100)));
  return { lance, gastoMaximo, gastos, comissao: (lance * zero(e.comissaoPct)) / 100, lucro };
}

/** Para revender: venda menos o lucro que você quer, menos os gastos. */
export function lanceParaRevender(e: EntradaLance): ContaLance {
  const gastoMaximo = zero(e.venda) / (1 + zero(e.lucroPct) / 100);
  return conta(e, gastoMaximo, zero(e.venda) - gastoMaximo);
}

/** Para uso próprio: o total fica dentro de uma parte da FIPE. */
export function lanceParaUsar(e: EntradaLance): ContaLance {
  const gastoMaximo = (zero(e.fipe) * zero(e.usoPct)) / 100;
  return conta(e, gastoMaximo, 0);
}

/** Se o martelo bater neste lance: quanto sai no total e quanto sobra na venda. */
export function seArrematarPor(lance: number, e: EntradaLance) {
  const total = zero(lance) * (1 + zero(e.comissaoPct) / 100) + zero(e.remocao) + zero(e.consertos) + zero(e.debitos) + zero(e.outros);
  const lucro = zero(e.venda) - total;
  return { total, lucro, retornoPct: total > 0 ? (lucro / total) * 100 : 0 };
}

/** Lê um valor digitado em reais: "12.500", "12500", "12.500,50", "R$ 900". Vazio ou inválido = null. */
export function lerReais(s: string): number | null {
  const t = s.replace(/[^\d.,]/g, "");
  if (!/\d/.test(t)) return null;
  // Com vírgula, o ponto é de milhar. Sem vírgula, só é milhar quando separa grupos de três.
  const n = Number(t.includes(",") ? t.replace(/\./g, "").replace(",", ".") : /^\d{1,3}(\.\d{3})+$/.test(t) ? t.replace(/\./g, "") : t);
  return Number.isFinite(n) ? n : null;
}
