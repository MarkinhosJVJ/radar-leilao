"use client";
import { useState, useTransition } from "react";
import { convidarAparelho, removerAparelho, sair } from "@/app/entrar/acoes";
import { explicarErro } from "@/app/entrar/aparelho";
import { Icone } from "@/components/Icone";

type Aparelho = { id: string; nome: string; usado: string; atual: boolean };

/** Aparelhos que podem entrar no Radar. */
export function Acesso({ aparelhos }: { aparelhos: Aparelho[] }) {
  const [link, setLink] = useState<string | null>(null);
  const [copiado, setCopiado] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [tirar, setTirar] = useState<string | null>(null);
  const [ocupado, iniciar] = useTransition();
  const fazer = (f: () => Promise<void>) =>
    iniciar(async () => {
      setErro(null);
      try {
        await f();
      } catch (e) {
        setErro(explicarErro(e));
      }
    });

  return (
    <section className="cartao p-4 sm:p-5" aria-labelledby="acesso">
      <h2 id="acesso" className="font-titulo text-xl font-bold">Quem pode entrar</h2>
      <ul className="mt-2 divide-y divide-slate-200">
        {aparelhos.map((a) => (
          <li key={a.id} className="flex flex-wrap items-center gap-x-3 gap-y-2 py-2.5">
            <Icone nome="aparelho" className="size-6 text-slate-600" />
            <div className="min-w-0 flex-1">
              <p className="font-semibold">{a.nome}</p>
              <p className="text-sm text-slate-600">{a.atual ? "Este aparelho" : `Usado em ${a.usado}`}</p>
            </div>
            {!a.atual &&
              (tirar === a.id ? (
                <span className="flex gap-2">
                  <button type="button" className="botao bg-ruim hover:bg-ruim" disabled={ocupado} onClick={() => fazer(() => removerAparelho(a.id))}>Remover {a.nome}</button>
                  <button type="button" className="botao-sec" onClick={() => setTirar(null)}>Manter</button>
                </span>
              ) : (
                <button type="button" className="min-h-11 px-2 font-semibold text-ruim underline underline-offset-4" onClick={() => setTirar(a.id)}>Remover</button>
              ))}
          </li>
        ))}
      </ul>
      <div className="mt-3 flex flex-wrap gap-2">
        <button
          type="button"
          className="botao"
          disabled={ocupado}
          onClick={() => fazer(async () => {
            setCopiado(false);
            setLink(`${window.location.origin}/entrar#convite=${await convidarAparelho()}`);
          })}
        >
          Cadastrar outro aparelho
        </button>
        <button type="button" className="botao-sec" onClick={() => iniciar(() => sair())}>Sair</button>
      </div>
      {link && (
        <div className="mt-3 rounded-md bg-alerta-claro p-3">
          <p>Abra este link no outro aparelho. Ele vale uma vez, por 24 horas. Não repasse: quem abrir entra no seu Radar.</p>
          <div className="mt-2 flex flex-wrap gap-2">
            <input readOnly value={link} aria-label="Link de cadastro" className="campo flex-1" onFocus={(e) => e.target.select()} />
            <button type="button" className="botao-sec" onClick={() => fazer(async () => { await navigator.clipboard.writeText(link); setCopiado(true); })}>
              {copiado ? "Copiado" : "Copiar"}
            </button>
          </div>
        </div>
      )}
      {erro && <p role="alert" className="mt-3 rounded-md bg-ruim-claro p-3 text-ruim">{erro}</p>}
    </section>
  );
}
