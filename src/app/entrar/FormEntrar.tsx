"use client";
import { browserSupportsWebAuthn, startAuthentication, startRegistration } from "@simplewebauthn/browser";
import { useEffect, useState, useSyncExternalStore } from "react";
import { Icone } from "@/components/Icone";
import { cadastrar, comecarCadastro, comecarEntrada, entrar } from "./acoes";
import { explicarErro, nomeDoAparelho } from "./aparelho";

const assinar = (f: () => void) => {
  window.addEventListener("hashchange", f);
  return () => window.removeEventListener("hashchange", f);
};
/** O convite vem depois do "#", que o navegador não manda ao servidor nem deixa em registros. */
const lerConvite = () => new URLSearchParams(window.location.hash.slice(1)).get("convite");

export function FormEntrar() {
  const convite = useSyncExternalStore(assinar, lerConvite, () => null);
  const suporta = useSyncExternalStore(() => () => {}, browserSupportsWebAuthn, () => true);
  const [ocupado, setOcupado] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  useEffect(() => {
    // A página pode voltar do histórico com o botão travado.
    const f = () => setOcupado(false);
    window.addEventListener("pageshow", f);
    return () => window.removeEventListener("pageshow", f);
  }, []);

  const executar = async () => {
    setErro(null);
    setOcupado(true);
    try {
      let r: { ok: true } | { erro: string };
      if (convite) {
        const op = await comecarCadastro(convite);
        if ("erro" in op) throw new Error(op.erro);
        r = await cadastrar(await startRegistration({ optionsJSON: op }), nomeDoAparelho());
      } else {
        r = await entrar(await startAuthentication({ optionsJSON: await comecarEntrada() }));
      }
      if ("erro" in r) throw new Error(r.erro);
      // Recarrega de verdade: some o convite do endereço e as páginas já abrem com a sessão.
      window.location.replace("/");
    } catch (e) {
      setErro(explicarErro(e));
      setOcupado(false);
    }
  };

  if (!suporta)
    return <p role="alert" className="rounded-md bg-alerta-claro p-4 text-left">Este navegador não aceita entrada com o rosto. Abra o link no Safari, no Chrome ou no Edge.</p>;

  return (
    <div className="w-full space-y-4">
      <div>
        <h1 className="font-titulo text-2xl font-bold">{convite ? "Cadastre este aparelho" : "Entre com o rosto"}</h1>
        <p className="mt-1 text-slate-600">
          {convite ? "Use o mesmo rosto, digital ou PIN que desbloqueia este aparelho." : "Também vale a digital ou o PIN que desbloqueia este aparelho."}
        </p>
      </div>
      <button type="button" className="botao min-h-14 w-full text-lg" onClick={executar} disabled={ocupado}>
        <Icone nome="rosto" className="size-7" />
        {ocupado ? "Aguardando o aparelho…" : convite ? "Cadastrar meu rosto" : "Entrar"}
      </button>
      {erro && <p role="alert" className="rounded-md bg-ruim-claro p-3 text-left text-ruim">{erro}</p>}
      <p className="text-sm text-slate-600">Seu rosto não sai do aparelho. O Radar recebe só a confirmação.</p>
    </div>
  );
}
