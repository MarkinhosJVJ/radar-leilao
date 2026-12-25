import Link from "next/link";
import type { LoteComRaioX } from "@/lib/dados";
import { dataDoPreco, precoDa2aPraca, type Risco, type Valores } from "@/lib/raiox";
import { brl, dataBR, pct } from "@/lib/formato";
import { diaSP, horaSP, rotuloDia } from "@/lib/filtros-url";
import { BotaoFavorito } from "./BotaoFavorito";
import { Veredito } from "./Veredito";

const PRACA = { "1a": "1ª praça", "2a": "2ª praça", encerrado: "Encerrado", indefinida: "Praça ?" } as const;

/** Os motivos que mais pesam, para ler de relance (crítico e alto primeiro; "info" fica de fora). */
export function motivosPrincipais(riscos: Risco[], n = 3): Risco[] {
  return riscos.filter((r) => r.nivel !== "info").slice(0, n);
}

const ICONE_NIVEL = { critico: "✕", alto: "!", medio: "•", info: "·" } as const;
const COR_NIVEL = { critico: "text-ruim", alto: "text-alerta", medio: "text-yellow-700", info: "text-slate-500" } as const;

export function CardLote({ item }: { item: LoteComRaioX }) {
  const { lote, raiox } = item;
  const v = raiox.valores;
  const extra = lote.tipo === "extrajudicial";
  const semMotor = raiox.riscos.some((r) => ["mecanica", "motor-nao-testado", "depenado", "alagado"].includes(r.id));
  const foto = lote.fotos[0]?.url;
  const de2a = precoDa2aPraca(v);
  const dataPreco = dataDoPreco(lote, v);
  // Débitos têm linha própria no card.
  const motivos = motivosPrincipais(raiox.riscos.filter((r) => r.id !== "debitos-arrematante"));
  const principal = raiox.riscos.find((r) => r.nivel === "critico");
  return (
    <div className="cartao group relative flex flex-col overflow-hidden transition hover:shadow-md">
      <div className="relative">
      <Link href={`/lote/${lote.id}`} className="relative block aspect-[16/9] bg-slate-200">
        {foto ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={foto} alt={lote.titulo} className="h-full w-full object-cover" />
        ) : (
          <div className="grid h-full place-items-center px-6 text-center text-slate-500">
            <div>
              <div className="text-3xl">📷</div>
              <div className="text-xs font-medium">O leiloeiro não publicou fotos</div>
              <div className="text-[10px]">Só dê lance depois de ver o carro</div>
            </div>
          </div>
        )}
        <span className="absolute left-2 top-2 rounded bg-white/90 px-1.5 py-0.5 text-[10px] font-bold text-marca">
          {extra ? (lote.origem === "banco" ? "BANCO" : "FROTA") : "JUDICIAL"}
        </span>
        <span className="absolute right-2 top-2 rounded bg-marca/90 px-1.5 py-0.5 text-[10px] font-bold text-white">
          {extra ? (v.praca === "encerrado" ? "Encerrado" : "Leilão aberto") : PRACA[v.praca]}
        </span>
        {item.novo && (
          <span className="absolute bottom-2 left-2 rounded bg-bom px-1.5 py-0.5 text-[10px] font-bold text-white">NOVO</span>
        )}
      </Link>
      <BotaoFavorito id={lote.id} favorito={lote.favorito} titulo={lote.titulo} className="absolute bottom-2 right-2" />
      </div>
      <div className="flex flex-1 flex-col gap-3 p-4">
        <Link href={`/lote/${lote.id}`}>
          <h3 className="line-clamp-2 font-semibold group-hover:text-marca-2">{lote.titulo}</h3>
          <p className="mt-0.5 text-xs font-medium uppercase text-slate-500">
            📍 {lote.cidade ?? "Cidade ?"}/{lote.uf ?? "SP"} · {item.leiloeiro ?? "—"}
          </p>
          {extra && lote.comitente && <p className="mt-0.5 truncate text-xs text-slate-600">Vendido por {lote.comitente}</p>}
        </Link>
        <Veredito v={raiox.veredito} sub={principal?.curto ? `${principal.titulo}: ${principal.curto}` : principal?.titulo} />
        <div className="grid grid-cols-3 gap-2 text-center">
          <Tile
            valor={brl(v.lanceBase)}
            rotulo={v.origemLance === "lance atual" ? "Lance atual" : de2a ? "Mín. 2ª praça" : extra ? "Lance inicial" : "Lance mín."}
          />
          <Tile valor={pct(v.descontoFipePct)} rotulo="abaixo FIPE" destaque={(v.descontoFipePct ?? 0) >= 20} />
          <TileData d={dataPreco} rotulo={de2a ? "2ª praça" : "leilão"} />
        </div>
        {de2a && lote.data1aPraca && (
          <p className="-mt-1 text-xs text-slate-600">
            Antes, 1ª praça em {dataBR(lote.data1aPraca)} às {horaSP(lote.data1aPraca)} por{" "}
            <span className="font-medium">{brl(v.lanceMinimoVigente)}</span>
            {v.lanceMinimoVigente && lote.avaliacao && v.lanceMinimoVigente >= lote.avaliacao ? " (valor cheio da avaliação)" : ""}
          </p>
        )}
        {v.limites && (
          <div className="rounded-md bg-slate-100 px-2 py-1.5 text-xs text-slate-700">
            <p className="font-semibold">Seu lance máximo{semMotor && " (tire daqui o conserto do motor)"}</p>
            <p>
              Revender: <strong>{v.limites.revenda ? `até ${brl(v.limites.revenda)}` : "não compensa"}</strong> · Uso próprio:{" "}
              <strong>{v.limites.uso ? `até ${brl(v.limites.uso)}` : "não compensa"}</strong>
            </p>
          </div>
        )}
        <LinhaDebitos d={v.debitos} extra={extra} />
        {motivos.length ? (
          <ul className="space-y-1 text-xs" aria-label="Principais pontos">
            {motivos.map((r) => (
              <li key={r.id} className="flex gap-1.5">
                <span className={`w-3 shrink-0 text-center font-bold ${COR_NIVEL[r.nivel]}`}>{ICONE_NIVEL[r.nivel]}</span>
                <span>
                  <span className="font-medium">{r.titulo}</span>
                  {r.curto && <span className="text-slate-600">: {r.curto}</span>}
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-xs text-slate-600">{raiox.resumo}</p>
        )}
        <div className="mt-auto flex gap-2 pt-1">
          <Link href={`/lote/${lote.id}`} className="botao-sec flex-1 justify-center text-center text-xs">
            Raio-X completo
          </Link>
          {lote.url && (
            <a href={lote.url} target="_blank" rel="noopener noreferrer" className="botao flex-1 justify-center text-center text-xs">
              Ver no leiloeiro ↗
            </a>
          )}
        </div>
      </div>
    </div>
  );
}

/** Quem paga os débitos e quanto, numa linha. */
function LinhaDebitos({ d, extra }: { d: Valores["debitos"]; extra: boolean }) {
  const quanto = d.valor ? brl(d.valor) : null;
  const origem = d.fonte === "edital" ? (extra ? "texto do lote" : "edital") : d.fonte === "lei" ? "regra legal" : d.fonte === "sem-info" ? "o lote não diz" : "você marcou";
  return (
    <p className={`rounded-md px-2 py-1 text-xs ${d.ficam && d.valor !== 0 ? "bg-red-50 text-red-800" : "bg-emerald-50 text-emerald-800"}`}>
      <span className="font-semibold">Débitos{quanto ? ` ${quanto}` : ""}:</span>{" "}
      {d.ficam ? (d.valor === 0 ? "nada consta hoje; se surgir, é seu" : quanto ? "você paga, além do lance" : "você paga (valor não informado)") : extra ? "ficam com o vendedor" : "saem do preço, não do seu bolso"}
      <span className="opacity-70"> · {origem}</span>
    </p>
  );
}

function Tile({ valor, rotulo, destaque }: { valor: string; rotulo: string; destaque?: boolean }) {
  return (
    <div className="rounded-lg border border-slate-200 px-1 py-2">
      <div className={`text-sm font-bold ${destaque ? "text-bom" : ""}`}>{valor}</div>
      <div className="text-[10px] uppercase text-slate-500">{rotulo}</div>
    </div>
  );
}

/** Dia do leilão: "Hoje 14h" e "Amanhã 10h" ganham destaque. */
function TileData({ d, rotulo }: { d: Date | null; rotulo: string }) {
  if (!d) return <Tile valor="—" rotulo={rotulo} />;
  const hoje = diaSP(new Date());
  const r = rotuloDia(diaSP(d), hoje);
  const perto = r === "Hoje" || r === "Amanhã";
  return (
    <div className={`rounded-lg border px-1 py-2 ${perto ? "border-alerta/50 bg-alerta/10" : "border-slate-200"}`}>
      <div className={`text-sm font-bold ${perto ? "text-alerta" : ""}`}>{perto ? `${r} ${horaSP(d)}` : dataBR(d)}</div>
      <div className="text-[10px] uppercase text-slate-500">{perto ? rotulo : `${rotulo} · ${horaSP(d)}`}</div>
    </div>
  );
}
