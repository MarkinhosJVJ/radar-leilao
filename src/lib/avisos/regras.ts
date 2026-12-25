import type { LoteComRaioX } from "@/lib/filtros";
import { horaSP } from "@/lib/filtros-url";
import { brl } from "@/lib/formato";
import { dataDoPreco } from "@/lib/raiox";
import { tituloLimpo } from "@/lib/titulo";

/** `chave` identifica o aviso: o mesmo nunca é mandado duas vezes. */
export type Aviso = { chaves: string[]; titulo: string; texto: string; url: string };

const HORA = 3_600_000;

const horaLocal = (d: Date) => Number(d.toLocaleString("en-US", { timeZone: "America/Sao_Paulo", hour: "numeric", hourCycle: "h23" }));

/**
 * O que avisar agora:
 * - favorito que fecha em menos de 1 hora (a qualquer hora) ou em menos de 24 horas (das 8h às 21h);
 * - favorito cujo lance passou do seu limite;
 * - carros novos com selo verde, ou que ficaram verdes ao passar para a 2ª praça, juntos num aviso só (das 8h às 21h).
 */
export function avisosDeAgora(itens: LoteComRaioX[], jaMandados: Set<string>, agora = new Date()): Aviso[] {
  const h = horaLocal(agora);
  const deDia = h >= 8 && h < 21;
  const out: Aviso[] = [];
  const novos: { chave: string; i: LoteComRaioX }[] = [];

  for (const i of itens) {
    const { lote, raiox } = i;
    if (lote.situacao !== "aberto" || raiox.valores.praca === "encerrado") continue;
    const quando = dataDoPreco(lote, raiox.valores);
    const falta = quando ? quando.getTime() - agora.getTime() : null;
    if (falta != null && falta <= 0) continue;
    const nome = tituloLimpo(lote);
    const url = `/lote/${lote.id}`;
    const rodada = quando?.getTime() ?? 0;
    const verbo = lote.tipo === "direta" ? "A venda encerra" : "O leilão é";
    const teto = raiox.teto.revenda || raiox.teto.uso;
    const limite = teto ? ` Seu limite: ${brl(teto)}.` : "";

    if (lote.favorito) {
      const [dia, hora] = [`dia:${lote.id}:${rodada}`, `hora:${lote.id}:${rodada}`];
      if (falta != null && falta <= HORA) {
        // Quem já recebeu o de 1 hora não precisa mais do de um dia.
        if (!jaMandados.has(hora)) out.push({ chaves: [hora, dia], titulo: `Falta menos de 1 hora: ${nome}`, texto: `${verbo} às ${horaSP(quando!)}.${limite}`, url });
      } else if (falta != null && falta <= 24 * HORA && deDia && !jaMandados.has(dia)) {
        out.push({ chaves: [dia], titulo: `Está chegando: ${nome}`, texto: `${verbo} ${horaLocalDia(quando!, agora)} às ${horaSP(quando!)}.${limite}`, url });
      }
      const passou = `limite:${lote.id}:${rodada}`;
      if (teto && lote.lanceAtual && raiox.valores.origemLance === "lance atual" && lote.lanceAtual > teto && deDia && !jaMandados.has(passou))
        out.push({ chaves: [passou], titulo: `Passou do seu limite: ${nome}`, texto: `O lance está em ${brl(lote.lanceAtual)}.${limite}`, url });
    }

    // Na 1ª praça o preço costuma ser cheio: o carro só vira oportunidade quando passa para a 2ª.
    const d1 = lote.data1aPraca?.getTime();
    const virou = raiox.valores.praca === "2a" && d1 != null && agora.getTime() - d1 <= 48 * HORA;
    const novo = virou ? `segunda:${lote.id}:${d1}` : `novo:${lote.id}:${lote.criadoEm.getTime()}`;
    if ((i.novo || virou) && raiox.veredito === "recomendado" && deDia && !jaMandados.has(novo)) novos.push({ chave: novo, i });
  }

  if (novos.length) {
    const nomes = novos.map((x) => tituloLimpo(x.i.lote));
    const unico = novos.length === 1;
    out.push({
      chaves: novos.map((x) => x.chave),
      titulo: unico ? `Carro recomendado: ${nomes[0]}` : `${novos.length} carros recomendados`,
      texto: unico ? resumo(novos[0].i) : `${nomes.slice(0, 3).join(", ")}${nomes.length > 3 ? ` e mais ${nomes.length - 3}` : ""}.`,
      url: unico ? `/lote/${novos[0].i.lote.id}` : "/",
    });
  }
  return out;
}

const horaLocalDia = (d: Date, agora: Date) => {
  const dia = (x: Date) => x.toLocaleDateString("en-CA", { timeZone: "America/Sao_Paulo" });
  return dia(d) === dia(agora) ? "hoje" : "amanhã";
};

const resumo = ({ raiox: { valores: v } }: LoteComRaioX) =>
  `${brl(v.custoTotal)} com tudo${v.descontoFipePct != null ? `, ${Math.round(v.descontoFipePct)}% abaixo da FIPE` : ""}.`;

/** Só aceitamos endereços dos serviços de aviso dos navegadores: o servidor manda mensagens para eles. */
export function enderecoDeAvisoValido(endpoint: unknown): endpoint is string {
  if (typeof endpoint !== "string" || endpoint.length > 1000) return false;
  try {
    const u = new URL(endpoint);
    return u.protocol === "https:" && !u.port && !u.username && /^(fcm\.googleapis\.com|([a-z0-9-]+\.)*push\.apple\.com|updates\.push\.services\.mozilla\.com|([a-z0-9-]+\.)+notify\.windows\.com)$/.test(u.hostname);
  } catch {
    return false;
  }
}
