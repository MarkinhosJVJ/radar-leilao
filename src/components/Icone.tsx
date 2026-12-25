/** Ícones de traço (24×24), sempre acompanhados de texto ou rótulo. */
const TRACOS = {
  martelo: <><path d="m14 13-8.4 8.4a2.1 2.1 0 0 1-3-3L11 10" /><path d="m16 16 6-6M8 8l6-6M9 7l8 8M21 11l-8-8" /></>,
  banco: <><path d="M3 21h18M5 21V10M10 21V10M14 21V10M19 21V10M12 3 3 8h18z" /></>,
  chave: <><circle cx="7.5" cy="15.5" r="4.500" /><path d="m10.700 12.300 9.300-9.300M16 7l3 3M13 10l2 2" /></>,
  estrela: <path d="m12 2.8 2.8 5.8 6.3.9-4.6 4.4 1.1 6.3-5.6-3-5.6 3 1.1-6.3L2.9 9.5l6.3-.9z" />,
  busca: <><circle cx="11" cy="11" r="7" /><path d="m20.5 20.5-4.5-4.5" /></>,
  radar: <><path d="M12 12 18 6M19.1 4.9a10 10 0 1 0 2.8 5.6M16.2 7.8a6 6 0 1 0 1.7 3.3" /><circle cx="12" cy="12" r="1.5" /></>,
  ajustes: <><path d="M4 7h9M17 7h3M4 17h3M11 17h9" /><circle cx="15" cy="7" r="2" /><circle cx="9" cy="17" r="2" /></>,
  mais: <path d="M12 5v14M5 12h14" />,
  fechar: <path d="M6 6l12 12M18 6 6 18" />,
  seta: <path d="m6 9 6 6 6-6" />,
  voltar: <path d="m15 18-6-6 6-6" />,
  fora: <><path d="M14 4h6v6M20 4l-9 9" /><path d="M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5" /></>,
  certo: <path d="m5 12.5 4.5 4.5L19 7.5" />,
  alerta: <><path d="M12 8v5M12 16.5v.01" /><path d="M10.3 3.9 2.4 17.5A2 2 0 0 0 4.1 20.5h15.8a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z" /></>,
  local: <><path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0z" /><circle cx="12" cy="10" r="2.6" /></>,
  camera: <><path d="M3 3l18 18M9.5 5h5l1.5 2.5H20a1 1 0 0 1 1 1V17M17.5 19H4a1 1 0 0 1-1-1V8.500a1 1 0 0 1 1-1h2" /><path d="M9.800 10.500a3.500 3.500 0 0 0 4.800 4.900" /></>,
  rosto: <><path d="M4 8V6a2 2 0 0 1 2-2h2M16 4h2a2 2 0 0 1 2 2v2M20 16v2a2 2 0 0 1-2 2h-2M8 20H6a2 2 0 0 1-2-2v-2" /><path d="M9 9.500v1M15 9.500v1M12 9.500v3.200h-1M9 15.300a4.200 4.200 0 0 0 6 0" /></>,
  aparelho: <><rect x="7" y="2.500" width="10" height="19" rx="2" /><path d="M11 18.500h2" /></>,
} as const;

export type NomeIcone = keyof typeof TRACOS;

export function Icone({ nome, className = "size-5", cheio }: { nome: NomeIcone; className?: string; cheio?: boolean }) {
  return (
    <svg viewBox="0 0 24 24" className={`shrink-0 ${className}`} fill={cheio ? "currentColor" : "none"} stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      {TRACOS[nome]}
    </svg>
  );
}
