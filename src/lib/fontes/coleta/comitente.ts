import { normalizar } from "@/lib/raiox/texto";

/** De onde vem o carro de um leilão extrajudicial. Só estes dois entram na aba "Banco e frota". */
export type Origem = "banco" | "frota";

const SEGURO = /\bsegur(o|os|adora|adoras|idade)\b/;
const PUBLICO = /prefeitura|municipi|tribunal|\bvara\b|justica|detran|secretaria|governo|\bcamara\b|\bpatio\b|guincho|remoc(ao|oes)/;
const BANCO = /\b(banco|bank|financeira|financiamentos?|sicredi|sicoob|cresol|bradesco|itau|santander|consorcios?|leasing)\b|cooperativa de (poupanca e )?credito/;
const LOCADORA = /\b(locadora|locac(ao|oes)|localiza|movida|unidas|rent a car|frotas?)\b/;
/** Quem vive de revender carro, associação de proteção veicular etc.: carro de origem incerta. */
const REVENDA = /veiculos|automoveis|automotiv|\bmotors\b|\bauto\b|\bcar\b|leiloes|associacao|\bclube\b|beneficios|socorro mutuo|multimarcas/;
const EMPRESA = /\b(s\s?[/.]?\s?a|ltda|eireli|cooperativa|industria|agroindustria)\b/;

/**
 * Classifica o vendedor (comitente) pelo nome. Seguradora, pátio/órgão público, revenda e pessoa física
 * devolvem undefined e ficam fora do radar.
 */
export function origemDoComitente(nome: string | null | undefined): Origem | undefined {
  const n = normalizar(nome);
  if (!n || SEGURO.test(n) || PUBLICO.test(n)) return undefined;
  if (BANCO.test(n)) return "banco";
  if (LOCADORA.test(n)) return "frota";
  if (REVENDA.test(n)) return undefined;
  return EMPRESA.test(n) ? "frota" : undefined;
}

/** "BANCO PAN S.A" → "Banco Pan S.A" */
export function nomeDoComitente(nome: string): string {
  return nome
    .replace(/\s+-\s+\d+$/, "")
    .trim()
    .toLowerCase()
    .replace(/(^|[\s./-])(\p{L})/gu, (_, a: string, b: string) => a + b.toUpperCase())
    .replace(/\s(D[aeo]s?|E)(?=\s)/g, (c) => c.toLowerCase())
    .replace(/\bSa$/, "S.A");
}
