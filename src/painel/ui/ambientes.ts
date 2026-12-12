import { PAINEL, type Lugar, type LugarId, type PlaceIconName, type Secao } from "@/painel/painel.config";

// Os lugares do painel e as abas de cada um. Vinham fixos do studio (ambientes.ts); agora vêm do
// painel.config.ts, a marca e os módulos do cliente. O tipo guarda o nome antigo (Ambiente) para o núcleo
// continuar igual ao do studio.

export type AmbienteId = LugarId;
export type { PlaceIconName, Secao };
export type Ambiente = Lugar;

export const AMBIENTES: Ambiente[] = PAINEL.lugares;

export const TODAS_AS_SECOES = AMBIENTES.flatMap((a) => a.secoes);

// Seções que têm outras seções embaixo (Produtos, em /painel/loja, e Categorias, em /painel/loja/categorias):
// só acendem no próprio endereço.
const EXACT = new Set(TODAS_AS_SECOES.map((s) => s.href).filter((href) => href === PAINEL.base || TODAS_AS_SECOES.some((o) => o.href.startsWith(`${href}/`))));

/** Se uma seção é a página mostrada (ou uma página embaixo dela: um cliente embaixo de Clientes). */
export const secaoAtiva = (href: string, pathname: string) =>
  EXACT.has(href) ? pathname === href : pathname === href || pathname.startsWith(`${href}/`);

/** A aba em que uma página está: só o próprio endereço. */
export const secaoExata = (pathname: string) => TODAS_AS_SECOES.find((secao) => secao.href === pathname);

/** O lugar de uma página: pelo começo do endereço, o mais longo primeiro. */
export function ambienteDe(pathname: string): Ambiente {
  const porEndereco = [...AMBIENTES]
    .filter((a) => a.home !== PAINEL.base)
    .sort((a, b) => b.home.length - a.home.length)
    .find((a) => pathname === a.home || pathname.startsWith(`${a.home}/`));
  return porEndereco ?? AMBIENTES[0];
}

/**
 * A ação principal do lugar pede licença à tela antes de navegar: o Shell solta este evento (cancelável, com o
 * id do lugar) e, se uma tela o cancela, ela mesma atende (o Dinheiro abre o painel Lançar). Senão, vai ao
 * endereço da ação. Mesmo nome e uso do studio.
 */
export const AMBIENTE_ACTION = "painel:acao-do-lugar";

/** Pede ao Shell para trocar o tema (a área "Sua conta" usa): detail "light" | "dark". */
export const TROCAR_TEMA = "painel:trocar-tema";

/** Páginas que não são de nenhum lugar (12/12/2026): a conta e as notas. O topo mostra o nome delas, sem ação. */
export const PAGINAS_SOLTAS = [
  { prefixo: "/painel/conta", label: "Sua conta", detalhe: null },
  { prefixo: "/painel/notas", label: "Notas", detalhe: "Nota" },
] as const;

export const paginaSolta = (pathname: string) => PAGINAS_SOLTAS.find((p) => pathname === p.prefixo || pathname.startsWith(`${p.prefixo}/`)) ?? null;
