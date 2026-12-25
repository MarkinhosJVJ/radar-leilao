"use client";

import { useEffect, useState, useSyncExternalStore } from "react";

type PedidoInstalacao = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> };

// Onde a página está aberta: "app" (já instalado), "iphone" ou "outro". No servidor, "app" (não mostra nada).
const semInscricao = () => () => {};
function lerAmbiente() {
  if (window.matchMedia("(display-mode: standalone)").matches || (navigator as { standalone?: boolean }).standalone === true) return "app";
  return /iphone|ipad|ipod/i.test(navigator.userAgent) ? "iphone" : "outro";
}

// Botão "Instalar app": no Android e no Chrome/Edge abre a instalação do navegador;
// no iPhone explica o caminho pelo botão Compartilhar. Some quando o app já está instalado.
export function BotaoInstalar() {
  const [pedido, setPedido] = useState<PedidoInstalacao | null>(null);
  const [ajuda, setAjuda] = useState(false);
  const [instalouAgora, setInstalouAgora] = useState(false);
  const ambiente = useSyncExternalStore(semInscricao, lerAmbiente, () => "app");
  const instalado = instalouAgora || ambiente === "app";
  const iphone = ambiente === "iphone";

  useEffect(() => {
    const aoPedir = (e: Event) => {
      e.preventDefault();
      setPedido(e as PedidoInstalacao);
    };
    const aoInstalar = () => {
      setInstalouAgora(true);
      setPedido(null);
    };
    window.addEventListener("beforeinstallprompt", aoPedir);
    window.addEventListener("appinstalled", aoInstalar);
    return () => {
      window.removeEventListener("beforeinstallprompt", aoPedir);
      window.removeEventListener("appinstalled", aoInstalar);
    };
  }, []);

  if (instalado || (!pedido && !iphone)) return null;

  return (
    <div className="relative">
      <button
        type="button"
        className="min-h-11 px-2 font-semibold text-marca underline underline-offset-4"
        onClick={async () => {
          if (pedido) {
            await pedido.prompt();
            await pedido.userChoice;
            setPedido(null);
          } else {
            setAjuda((v) => !v);
          }
        }}
      >
        Instalar app
      </button>
      {ajuda && (
        <div className="absolute right-0 z-10 mt-2 w-64 rounded-lg border border-slate-400 bg-white p-3 shadow-lg">
          No Safari, toque em <strong>Compartilhar</strong> (o quadrado com a seta) e depois em{" "}
          <strong>Adicionar à Tela de Início</strong>.
        </div>
      )}
    </div>
  );
}
