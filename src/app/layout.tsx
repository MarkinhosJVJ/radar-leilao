import type { Metadata, Viewport } from "next";
import { Barlow, Barlow_Semi_Condensed } from "next/font/google";
import { Suspense } from "react";
import { Navegacao } from "@/components/Navegacao";
import { BotaoInstalar } from "./botao-instalar";
import "./globals.css";

// Barlow nasceu das placas de carro e de estrada.
const barlow = Barlow({ variable: "--font-barlow", subsets: ["latin"], weight: ["400", "500", "600", "700"] });
const barlowSemi = Barlow_Semi_Condensed({ variable: "--font-barlow-semi", subsets: ["latin"], weight: ["600", "700"] });

export const metadata: Metadata = {
  title: { default: "Radar 2ª Praça", template: "%s | Radar 2ª Praça" },
  description: "Carros em leilão em São Paulo, com raio-X de edital, processo e custos.",
  applicationName: "Radar 2ª Praça",
  appleWebApp: { capable: true, title: "Radar 2ª", statusBarStyle: "default" },
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  themeColor: "#ffffff",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="pt-BR" className={`${barlow.variable} ${barlowSemi.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col font-sans">
        <Suspense fallback={<div className="h-14 border-b border-slate-300/70 bg-white sm:h-16" />}>
          <Navegacao>
            <BotaoInstalar />
          </Navegacao>
        </Suspense>
        <main className="mx-auto w-full max-w-6xl flex-1 px-3 py-5 sm:px-4 sm:py-7">{children}</main>
        <footer className="mx-auto w-full max-w-6xl px-4 pb-24 pt-4 text-sm text-slate-600 md:pb-8">
          O raio-X automático ajuda a decidir, mas não substitui ler o edital e o processo.
        </footer>
      </body>
    </html>
  );
}
