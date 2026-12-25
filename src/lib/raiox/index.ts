import { riscosDeValores, riscosDoLote, riscosDoProcesso } from "./riscos";
import { foraDoJudicial } from "./canais";
import type { Config, LoteRaioX, ProcessoRaioX, RaioX, Risco, Veredito } from "./tipos";
import { calcularTeto, calcularValores } from "./valores";

export * from "./tipos";
export { calcularValores, dataDoPreco, entraNoRadar, precoDa2aPraca } from "./valores";

const PESO: Record<Risco["nivel"], number> = { critico: 0, alto: 1, medio: 2, info: 3 };

/**
 * Raio-X completo de um lote: valores, riscos e veredito.
 * - Algum risco crítico → não recomendado.
 * - Algum risco alto, ou desconto abaixo do mínimo, ou dados faltando → atenção.
 * - Senão → recomendado (pré-análise: ainda falta a conferência humana).
 */
export function raioX(
  lote: LoteRaioX,
  processo: ProcessoRaioX | null,
  cfg: Config,
  agora = new Date(),
): RaioX {
  const valores = calcularValores(lote, cfg, agora);
  const riscos = [
    ...riscosDoLote(lote),
    ...(foraDoJudicial(lote.tipo) ? [] : riscosDoProcesso(processo, Boolean(lote.processo), agora)),
    ...riscosDeValores(lote, valores, cfg, agora),
  ].sort((a, b) => PESO[a.nivel] - PESO[b.nivel]);

  const criticos = riscos.filter((r) => r.nivel === "critico");
  const altos = riscos.filter((r) => r.nivel === "alto");
  const medios = riscos.filter((r) => r.nivel === "medio");

  let veredito: Veredito;
  let resumo: string;
  if (criticos.length) {
    veredito = "nao_recomendado";
    resumo = `Veículo apresenta riscos relevantes ao arrematante: ${criticos
      .map((r) => r.titulo.toLowerCase())
      .join("; ")}.`;
  } else if (altos.length || medios.some((r) => ["sem-fipe", "sem-lance", "desconto-baixo", "so-uso", "versao-decide"].includes(r.id))) {
    veredito = "atencao";
    const motivos = [...altos, ...medios].slice(0, 3).map((r) => r.titulo.toLowerCase());
    resumo = `Pode valer a pena, mas confira antes: ${motivos.join("; ")}.`;
  } else {
    veredito = "recomendado";
    resumo =
      valores.descontoFipePct != null
        ? `Sem riscos relevantes no texto do lote e ${valores.descontoFipePct.toFixed(0)}% abaixo da FIPE, já com custos.`
        : "Sem riscos relevantes encontrados.";
  }

  // Nota: desconto puxa para cima, riscos puxam para baixo.
  const base = Math.max(0, Math.min(60, (valores.descontoFipePct ?? 0) * 1.2));
  const penal = criticos.length * 60 + altos.length * 20 + medios.length * 6;
  const nota = Math.max(0, Math.min(100, Math.round(40 + base - penal)));

  return { valores, teto: calcularTeto(lote, valores, cfg, riscos), riscos, veredito, resumo, nota };
}

export const ROTULO_VEREDITO: Record<Veredito, { titulo: string; sub: string }> = {
  recomendado: { titulo: "Recomendado", sub: "Pré-análise sem riscos relevantes" },
  atencao: { titulo: "Atenção", sub: "Confira os pontos antes de decidir" },
  nao_recomendado: { titulo: "Não recomendamos", sub: "Veículo apresenta riscos relevantes" },
};
