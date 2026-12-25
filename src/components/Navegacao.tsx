"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Icone, type NomeIcone } from "./Icone";
import { Placa } from "./Placa";

const ABAS: { href: string; rotulo: string; curto: string; icone: NomeIcone; tambem?: string[] }[] = [
  { href: "/", rotulo: "Judicial", curto: "Judicial", icone: "martelo" },
  { href: "/banco-e-frota", rotulo: "Banco e frota", curto: "Banco", icone: "banco" },
  { href: "/venda-direta", rotulo: "Venda direta", curto: "Direta", icone: "chave" },
  { href: "/favoritos", rotulo: "Favoritos", curto: "Favoritos", icone: "estrela" },
  { href: "/coletas", rotulo: "Buscas", curto: "Buscas", icone: "radar", tambem: ["/importar"] },
  { href: "/config", rotulo: "Ajustes", curto: "Ajustes", icone: "ajustes" },
];

const ativa = (caminho: string, a: (typeof ABAS)[number]) => caminho === a.href || !!a.tambem?.includes(caminho);

/** Menu no topo (computador) e embaixo, ao alcance do dedo (celular). Some na tela de entrar. */
export function Navegacao({ children }: { children?: React.ReactNode }) {
  const caminho = usePathname();
  if (caminho === "/entrar") return null;
  return (
    <>
      <header className="sticky top-0 z-30 border-b border-slate-300/70 bg-white">
        <div className="mx-auto flex h-14 max-w-6xl items-center gap-6 px-4 sm:h-16">
          <Link href="/" aria-label="Radar 2ª Praça, início" className="rounded-md">
            <Placa />
          </Link>
          <nav aria-label="Principal" className="hidden h-full md:flex">
            {ABAS.map((a) => {
              const on = ativa(caminho, a);
              return (
                <Link
                  key={a.href}
                  href={a.href}
                  aria-current={on ? "page" : undefined}
                  className={`flex items-center border-b-[3px] px-3 pt-[3px] font-semibold ${on ? "border-marca text-marca" : "border-transparent text-slate-600 hover:text-asfalto"}`}
                >
                  {a.rotulo}
                </Link>
              );
            })}
          </nav>
          <div className="ml-auto flex items-center gap-1">
            {children}
            {/* No celular o rodapé comporta cinco abas; os ajustes ficam aqui em cima. */}
            <Link
              href="/config"
              aria-label="Ajustes"
              aria-current={caminho === "/config" ? "page" : undefined}
              className={`-mr-2 grid size-11 place-items-center rounded-md md:hidden ${caminho === "/config" ? "text-marca" : "text-slate-600"}`}
            >
              <Icone nome="ajustes" className="size-6" />
            </Link>
          </div>
        </div>
      </header>
      <nav aria-label="Principal" className="fixed inset-x-0 bottom-0 z-30 border-t border-slate-300 bg-white pb-[env(safe-area-inset-bottom)] md:hidden">
        <ul className="grid grid-cols-5">
          {ABAS.filter((a) => a.href !== "/config").map((a) => {
            const on = ativa(caminho, a);
            return (
              <li key={a.href}>
                <Link href={a.href} aria-current={on ? "page" : undefined} className={`flex h-14 flex-col items-center justify-center gap-0.5 text-xs font-semibold ${on ? "text-marca" : "text-slate-600"}`}>
                  <Icone nome={a.icone} className="size-[22px]" cheio={on && a.icone === "estrela"} />
                  {a.curto}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
    </>
  );
}
