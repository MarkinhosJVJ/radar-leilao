import { NextResponse, type NextRequest } from "next/server";
import { COOKIE_SESSAO } from "@/lib/seguranca/cookie";

/**
 * Primeira barreira: sem cookie de sessão, vai para a tela de entrar.
 * A conferência de verdade é feita em cada página, ação e rota (`exigirSessao`).
 */
export function proxy(req: NextRequest) {
  if (req.cookies.has(COOKIE_SESSAO)) return NextResponse.next();
  if (req.nextUrl.pathname.startsWith("/api/")) return Response.json({ erro: "Entre no Radar primeiro." }, { status: 401 });
  const url = req.nextUrl.clone();
  url.pathname = "/entrar";
  url.search = "";
  return NextResponse.redirect(url);
}

export const config = {
  // Fora da barreira: a tela de entrar, os arquivos do app e as rotas que têm chave própria.
  matcher: ["/((?!entrar|api/agendado|api/coletar|api/receber|sw.js|_next/|favicon.ico|icone-|apple-icon|manifest.webmanifest).*)"],
};
