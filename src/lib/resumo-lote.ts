import type { Lote } from "@/lib/db/schema";
import type { Compromisso } from "@/lib/agenda";
import { brl, dataBR, pct } from "@/lib/formato";
import { dataDoPreco, type RaioX, ROTULO_VEREDITO } from "@/lib/raiox";
import { tituloLimpo } from "@/lib/titulo";

const local = (l: Lote) => [l.cidade, l.uf && l.uf !== "?" ? l.uf : null].filter(Boolean).join(", ");

const limite = (l: Lote, r: RaioX) =>
  r.teto.revenda ? `${l.tipo === "direta" ? "Pagar" : "Lance"} no máximo: ${brl(r.teto.revenda)} para revender` : r.teto.uso ? `${l.tipo === "direta" ? "Pagar" : "Lance"} no máximo: ${brl(r.teto.uso)}, só para usar` : null;

/** Leilão que ainda vai acontecer, pronto para a agenda. null se já passou ou não tem data. */
export function compromissoDoLote(l: Lote, r: RaioX, agora = new Date()): Compromisso | null {
  const quando = dataDoPreco(l, r.valores);
  if (!quando || quando <= agora) return null;
  return {
    id: l.id,
    titulo: `${l.tipo === "direta" ? "Encerra a venda" : "Leilão"}: ${tituloLimpo(l)}`,
    quando,
    detalhes: [`${l.tipo === "direta" ? "Preço" : "Lance"}: ${brl(r.valores.lanceBase)}`, limite(l, r)].filter(Boolean).join("\n"),
    local: [l.localGuarda, local(l)].filter(Boolean).join(", ") || undefined,
    link: l.url,
  };
}

/** Texto para mandar a quem vai comprar junto. O link é o do leiloeiro, que abre sem login. */
export function textoDoLote(l: Lote, r: RaioX): string {
  const v = r.valores;
  const quando = dataDoPreco(l, v);
  const alertas = r.riscos.filter((x) => x.nivel === "critico" || x.nivel === "alto").slice(0, 3);
  return [
    `*${tituloLimpo(l)}*`,
    local(l),
    "",
    `${l.tipo === "direta" ? "Preço" : "Lance"}: ${brl(v.lanceBase)}`,
    v.custoTotal != null ? `Com todos os custos: ${brl(v.custoTotal)}` : null,
    l.fipeValor ? `FIPE: ${brl(l.fipeValor)}${v.descontoFipePct != null ? (v.descontoFipePct >= 0 ? ` (${pct(v.descontoFipePct)} abaixo)` : ` (${pct(-v.descontoFipePct)} acima)`) : ""}` : null,
    limite(l, r),
    quando ? `${l.tipo === "direta" ? "Encerra" : "Leilão"}: ${dataBR(quando, true)}` : null,
    "",
    `Análise: ${ROTULO_VEREDITO[r.veredito].titulo}`,
    ...alertas.map((x) => `- ${x.titulo}`),
    l.url ? `\n${l.url}` : null,
  ]
    .filter((x) => x != null)
    .join("\n");
}
