"use client";
import { useEffect, useState, useTransition } from "react";
import { desligarAvisos, ligarAvisos, testarAviso } from "./acoes-avisos";

type Estado = "vendo" | "sem-suporte" | "instalar" | "bloqueado" | "desligado" | "ligado";

const registrar = () => navigator.serviceWorker.register("/sw.js", { scope: "/", updateViaCache: "none" });

function dados(s: PushSubscription) {
  const j = s.toJSON();
  return { endpoint: s.endpoint, p256dh: j.keys?.p256dh ?? "", auth: j.keys?.auth ?? "" };
}

function chaveEmBytes(b64: string): Uint8Array<ArrayBuffer> {
  const bruto = atob(b64.replace(/-/g, "+").replace(/_/g, "/") + "=".repeat((4 - (b64.length % 4)) % 4));
  const out = new Uint8Array(bruto.length);
  for (let i = 0; i < bruto.length; i++) out[i] = bruto.charCodeAt(i);
  return out;
}

async function lerEstado(): Promise<Estado> {
  if (!("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window))
    // No iPhone os avisos só existem com o app na tela de início.
    return /iphone|ipad|ipod/i.test(navigator.userAgent) ? "instalar" : "sem-suporte";
  if (Notification.permission === "denied") return "bloqueado";
  const reg = await navigator.serviceWorker.getRegistration("/");
  const s = await reg?.pushManager.getSubscription();
  if (!s) return "desligado";
  await ligarAvisos(dados(s));
  return "ligado";
}

/** Liga e desliga os avisos neste aparelho. */
export function Avisos({ chave }: { chave: string }) {
  const [estado, setEstado] = useState<Estado>("vendo");
  const [recado, setRecado] = useState<{ ruim?: boolean; texto: string } | null>(null);
  const [ocupado, iniciar] = useTransition();

  useEffect(() => {
    let vivo = true;
    lerEstado()
      .catch(() => "desligado" as const)
      .then((e) => vivo && setEstado(e));
    return () => {
      vivo = false;
    };
  }, []);

  const fazer = (f: () => Promise<void>) =>
    iniciar(async () => {
      setRecado(null);
      try {
        await f();
      } catch {
        setRecado({ ruim: true, texto: "Não deu certo. Confira a internet e tente de novo." });
      }
    });

  const inscricao = async () => (await navigator.serviceWorker.getRegistration("/"))?.pushManager.getSubscription();

  const ligar = () =>
    fazer(async () => {
      const p = await Notification.requestPermission();
      if (p !== "granted") {
        setEstado(p === "denied" ? "bloqueado" : "desligado");
        return;
      }
      await registrar();
      const reg = await navigator.serviceWorker.ready;
      const s = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: chaveEmBytes(chave) });
      try {
        await ligarAvisos(dados(s));
      } catch (e) {
        await s.unsubscribe();
        throw e;
      }
      setEstado("ligado");
      const ok = await testarAviso(s.endpoint);
      setRecado(ok ? { texto: "Mandamos um aviso de teste." } : { ruim: true, texto: "Os avisos foram ligados, mas o teste não chegou. Toque em Mandar teste." });
    });

  return (
    <section id="avisos" className="cartao scroll-mt-24 p-4 sm:p-5" aria-labelledby="avisos-titulo">
      <h2 id="avisos-titulo" className="font-titulo text-xl font-bold">Avisos neste aparelho</h2>
      <ul className="mt-2 list-disc space-y-1 pl-5">
        <li>Favorito perto de encerrar: um dia antes e na última hora.</li>
        <li>Lance de um favorito passou do seu limite.</li>
        <li>Carro novo recomendado.</li>
      </ul>
      <div className="mt-3 min-h-11">
        {estado === "vendo" && <p className="text-slate-600">Verificando este aparelho…</p>}
        {estado === "sem-suporte" && <p className="text-slate-600">Este navegador não recebe avisos. Use o Chrome, o Edge ou o Safari atualizado.</p>}
        {estado === "instalar" && <p>No iPhone, primeiro ponha o Radar na tela de início: no Safari, toque em <strong>Compartilhar</strong> e em <strong>Adicionar à Tela de Início</strong>. Depois abra por lá e volte aqui.</p>}
        {estado === "bloqueado" && <p>Os avisos do Radar estão bloqueados neste aparelho. Libere nas configurações do navegador, em Notificações, e abra esta tela de novo.</p>}
        {estado === "desligado" && <button type="button" className="botao" disabled={ocupado} onClick={ligar}>{ocupado ? "Ligando…" : "Ligar avisos"}</button>}
        {estado === "ligado" && (
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              className="botao-sec"
              disabled={ocupado}
              onClick={() => fazer(async () => {
                const s = await inscricao();
                const ok = s && (await testarAviso(s.endpoint));
                setRecado(ok ? { texto: "Mandamos um aviso de teste." } : { ruim: true, texto: "O teste não chegou. Desligue e ligue os avisos de novo." });
              })}
            >
              Mandar teste
            </button>
            <button
              type="button"
              className="min-h-11 px-2 font-semibold text-ruim underline underline-offset-4"
              disabled={ocupado}
              onClick={() => fazer(async () => {
                const s = await inscricao();
                if (s) {
                  await desligarAvisos(s.endpoint);
                  await s.unsubscribe();
                }
                setEstado("desligado");
              })}
            >
              Desligar avisos
            </button>
          </div>
        )}
      </div>
      {recado && <p role="status" className={`mt-3 rounded-md p-3 ${recado.ruim ? "bg-ruim-claro text-ruim" : "bg-bom-claro text-bom"}`}>{recado.texto}</p>}
    </section>
  );
}
