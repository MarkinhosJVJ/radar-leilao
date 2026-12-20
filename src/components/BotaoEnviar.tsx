"use client";
import { useFormStatus } from "react-dom";

export function BotaoEnviar({ children, carregando, sec }: { children: React.ReactNode; carregando?: string; sec?: boolean }) {
  const { pending } = useFormStatus();
  return (
    <button className={sec ? "botao-sec" : "botao"} disabled={pending}>
      {pending ? (carregando ?? "Salvando…") : children}
    </button>
  );
}
