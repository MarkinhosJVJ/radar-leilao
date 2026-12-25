import Link from "next/link";
import type { LoteComRaioX } from "@/lib/dados";
import { diaSP, horaSP, rotuloDia } from "@/lib/filtros-url";
import { brl } from "@/lib/formato";
import { dataDoPreco, precoDa2aPraca, type Risco } from "@/lib/raiox";
import { foraDoJudicial } from "@/lib/raiox/canais";
import { fotosDoCarro, tituloLimpo } from "@/lib/titulo";
import { BotaoFavorito } from "./BotaoFavorito";
import { FotoCarro } from "./FotoCarro";
import { Regua } from "./Regua";
import { TEXTO_NIVEL, VEREDITO } from "./Veredito";

/** Os motivos que mais pesam, para ler de relance (crítico e alto primeiro; "info" fica de fora). */
export function motivosPrincipais(riscos: Risco[], n = 3): Risco[] {
  return riscos.filter((r) => r.nivel !== "info").slice(0, n);
}

/** Card de um carro: no celular a foto fica ao lado, para caber mais carros na tela. */
export function CardLote({ item, descontoMinimo, prioridade }: { item: LoteComRaioX; descontoMinimo: number; prioridade?: boolean }) {
  const { lote, raiox } = item;
  const { valores: v, teto } = raiox;
  const direta = lote.tipo === "direta";
  const extra = foraDoJudicial(lote.tipo);
  const de2a = precoDa2aPraca(v);
  const nome = tituloLimpo(lote);
  const ver = VEREDITO[raiox.veredito];
  const motivos = motivosPrincipais(raiox.riscos, 2);
  const local = [lote.cidade, lote.uf && lote.uf !== "?" ? lote.uf : null].filter(Boolean).join(", ") || "Cidade não informada";
  const rotuloLance = v.origemLance === "lance atual" ? "Lance atual" : v.origemLance === "seu lance pretendido" ? "Seu lance" : direta ? "Oferta no site" : extra ? "Lance inicial" : de2a || v.praca === "2a" ? "Mínimo da 2ª praça" : "Lance mínimo";

  return (
    <article className="cartao group relative flex flex-col overflow-hidden focus-within:border-marca hover:border-slate-400">
      <div className="flex sm:block">
        <div className="relative w-[38%] shrink-0 sm:w-full">
          <FotoCarro fotos={fotosDoCarro(lote.fotos).slice(0, 4).map((f) => f.url)} alt={nome} prioridade={prioridade} className="absolute inset-0 size-full sm:static sm:aspect-[16/10]" />
          <Quando d={dataDoPreco(lote, v)} encerrado={v.praca === "encerrado"} />
        </div>
        <div className="min-w-0 flex-1 p-3 pr-13 sm:p-4 sm:pb-0 sm:pr-4">
          <h3 className="font-titulo text-lg font-bold leading-tight sm:text-xl">
            {/* O link cobre o card inteiro; a estrela fica por cima. */}
            <Link href={`/lote/${lote.id}`} className="line-clamp-2 outline-none after:absolute after:inset-0 group-hover:text-marca">
              {nome}
            </Link>
          </h3>
          <p className="mt-0.5 truncate text-sm text-slate-600">{local}</p>
          <p className="truncate text-sm text-slate-600">{extra && lote.comitente ? `${lote.comitente}, por ${item.leiloeiro ?? "leiloeiro"}` : (item.leiloeiro ?? "Leiloeiro não informado")}</p>
          <p className={`mt-1.5 flex items-center gap-2 font-semibold ${ver.texto}`}>
            <span className={`size-2.5 shrink-0 rounded-full ${ver.ponto}`} aria-hidden />
            {ver.titulo}
            {item.novo && <span className="rounded-sm bg-faixa px-1.5 text-xs font-bold leading-5 text-asfalto">Novo</span>}
          </p>
        </div>
      </div>
      <div className="flex flex-1 flex-col gap-3 p-3 pt-3 sm:p-4">
        <Regua custo={v.custoTotal} fipe={lote.fipeValor} desconto={v.descontoFipePct} minimo={descontoMinimo} />
        <dl className="space-y-0.5 text-sm">
          <Linha k={rotuloLance} v={brl(v.lanceBase)} />
          {teto.revenda != null && <Linha k={direta ? "Pague no máximo" : "Seu lance máximo"} v={teto.revenda || teto.uso ? `${brl(teto.revenda || teto.uso)}${teto.revenda ? " para revender" : " para usar"}` : "não compensa"} />}
        </dl>
        {motivos.length > 0 && (
          <ul className="mt-auto space-y-1 border-t border-slate-200 pt-2.5 text-sm" aria-label="Principais pontos">
            {motivos.map((r) => (
              <li key={r.id} className="leading-snug">
                <span className={`font-semibold ${TEXTO_NIVEL[r.nivel]}`}>{r.titulo}</span>
                {r.curto && <span className="text-slate-600">: {r.curto}</span>}
              </li>
            ))}
          </ul>
        )}
      </div>
      <BotaoFavorito id={lote.id} favorito={lote.favorito} titulo={nome} className="absolute right-1.5 top-1.5" />
    </article>
  );
}

function Linha({ k, v }: { k: string; v: string }) {
  return (
    <div className="flex justify-between gap-3">
      <dt className="text-slate-600">{k}</dt>
      <dd className="text-right font-semibold">{v}</dd>
    </div>
  );
}

/** Dia do leilão, na foto. Hoje e amanhã vêm no amarelo da faixa. */
function Quando({ d, encerrado }: { d: Date | null; encerrado: boolean }) {
  if (!d) return null;
  const r = rotuloDia(diaSP(d), diaSP(new Date()));
  const perto = !encerrado && (r === "Hoje" || r === "Amanhã");
  return (
    <span className={`absolute bottom-0 left-0 rounded-tr-md px-2 py-1 text-sm font-bold leading-tight ${perto ? "bg-faixa text-asfalto" : "bg-white text-asfalto"}`}>
      {encerrado ? "Encerrado" : `${r.charAt(0).toUpperCase()}${r.slice(1)}, ${horaSP(d)}`}
    </span>
  );
}
