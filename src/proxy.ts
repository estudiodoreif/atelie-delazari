import { NextResponse, type NextRequest } from "next/server";

// O painel (/painel) é privado. Isto só procura o cookie de login, para quem chega sem ele ir direto para a
// página de entrar; cada página e cada ação do painel confere a sessão de novo (src/painel/auth.ts), e é
// isso que de fato protege os dados.
const SIGN_IN = "/painel/entrar";

export function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  if (pathname === SIGN_IN || request.cookies.has("payload-token")) return NextResponse.next();
  const url = new URL(SIGN_IN, request.url);
  // De volta à mesma tela (um pedido aberto por link, por exemplo) depois de entrar.
  if (pathname !== "/painel") url.searchParams.set("de", `${pathname}${search}`);
  return NextResponse.redirect(url);
}

export const config = { matcher: ["/painel", "/painel/:path*"] };
