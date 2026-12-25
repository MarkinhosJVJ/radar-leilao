import type { Metadata, Viewport } from "next";
import Link from "next/link";
import { BotaoInstalar } from "./botao-instalar";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });

export const metadata: Metadata = {
  title: "Radar 2ª Praça · Leilão judicial de carros em SP",
  description: "Encontre e analise carros em leilão judicial de 2ª praça em São Paulo, com raio-X de edital, processo e custos.",
  applicationName: "Radar 2ª Praça",
  appleWebApp: { capable: true, title: "Radar 2ª", statusBarStyle: "black" },
};

export const viewport: Viewport = {
  themeColor: "#0b1b3f",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="pt-BR" className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col font-sans">
        <header className="bg-marca text-white">
          <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-6 gap-y-2 px-4 py-3">
            <Link href="/" className="flex items-center gap-2 text-lg font-bold tracking-tight">
              <span className="grid h-8 w-8 place-items-center rounded-lg bg-white/10 text-sm">2ª</span>
              Radar 2ª Praça
            </Link>
            <nav className="flex flex-wrap gap-1 text-sm">
              <Link href="/" className="rounded-md px-3 py-1.5 hover:bg-white/10">Judicial</Link>
              <Link href="/banco-e-frota" className="rounded-md px-3 py-1.5 hover:bg-white/10">Banco e frota</Link>
              <Link href="/favoritos" className="rounded-md px-3 py-1.5 hover:bg-white/10">★ Favoritos</Link>
              <Link href="/coletas" className="rounded-md px-3 py-1.5 hover:bg-white/10">Coletas</Link>
              <Link href="/importar" className="rounded-md px-3 py-1.5 hover:bg-white/10">Adicionar lote</Link>
              <Link href="/config" className="rounded-md px-3 py-1.5 hover:bg-white/10">Configurações</Link>
            </nav>
            <BotaoInstalar />
          </div>
        </header>
        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6">{children}</main>
        <footer className="mx-auto w-full max-w-6xl px-4 py-6 text-xs text-slate-500">
          Ferramenta de apoio à decisão. O raio-X automático não substitui a leitura do edital e do processo.
        </footer>
      </body>
    </html>
  );
}
