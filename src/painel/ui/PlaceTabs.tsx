"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { createContext, Fragment, useContext, type ReactNode } from "react";
import { ambienteDe, secaoAtiva, secaoExata, type AmbienteId } from "@/painel/ui/ambientes";
import PlaceIcon from "@/painel/ui/PlaceIcon";
import type { SidebarSummary } from "@/painel/types";

// What waits in each place and tab (v4, 09/12/2026). The Shell keeps the counts fresh and hands them down
// through this context, so the tabs at the top of a page show the same numbers as the sidebar.

export const SummaryContext = createContext<SidebarSummary | null>(null);

type Count = { value: number; tone: "late" | "accent" | "quiet"; title: string };

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/** O número de uma aba: o que está atrasado ou esperando lá. */
export function tabCount(href: string, s: SidebarSummary): Count | null {
  switch (href) {
    case "/painel/pedidos":
      return s.pedidosAtrasados
        ? { value: s.pedidosAtrasados, tone: "late", title: plural(s.pedidosAtrasados, "pedido atrasado", "pedidos atrasados") }
        : s.novosContatos
          ? { value: s.novosContatos, tone: "accent", title: plural(s.novosContatos, "contato novo", "contatos novos") }
          : null;
    case "/painel/loja":
      return s.esgotados ? { value: s.esgotados, tone: "quiet", title: plural(s.esgotados, "peça esgotada", "peças esgotadas") } : null;
    case "/painel/dinheiro/pj":
      return s.aReceberAtrasado ? { value: s.aReceberAtrasado, tone: "late", title: plural(s.aReceberAtrasado, "recebimento atrasado", "recebimentos atrasados") } : null;
    default:
      return null;
  }
}

/** O número de um lugar na barra lateral: o mais urgente das suas abas. */
export function placeCount(id: AmbienteId, s: SidebarSummary): Count | null {
  switch (id) {
    case "hoje":
      return null;
    case "pedidos":
      return tabCount("/painel/pedidos", s) ?? (s.pedidosAbertos ? { value: s.pedidosAbertos, tone: "quiet", title: `${s.pedidosAbertos} em andamento` } : null);
    case "loja":
      return tabCount("/painel/loja", s);
    case "dinheiro":
      return tabCount("/painel/dinheiro/pj", s);
    case "clientes":
      return null;
  }
}

export function CountBadge({ count, className = "" }: { count: Count; className?: string }) {
  if (count.tone === "accent")
    return (
      <span
        title={count.title}
        className={`inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-[var(--accent)] px-1.5 text-[11.5px] font-semibold tabular-nums text-[var(--on-accent)] ${className}`}
      >
        {count.value}
      </span>
    );
  return (
    <span title={count.title} className={`font-mono text-[11.5px] tabular-nums ${count.tone === "late" ? "text-[var(--late)]" : "text-[var(--ink-faint)]"} ${className}`}>
      {count.value}
    </span>
  );
}

/**
 * The place's icon beside a page's title, on the place's tabs; elsewhere (a client, a hidden tool like
 * Conferir) `otherwise`, usually the way back.
 */
export function PlaceTitleIcon({ otherwise = null }: { otherwise?: ReactNode }) {
  const pathname = usePathname();
  const tab = secaoExata(pathname);
  if (!tab || tab.hidden) return otherwise;
  return <PlaceIcon name={ambienteDe(pathname).icon} className="size-10 flex-none sm:size-12" />;
}

/**
 * The place's sections as tabs under the page's title: a segmented track with the current tab on a white
 * thumb. Shown only on a tab's own page (a client's page, say, has its way back instead).
 */
export function PlaceTabs({ className = "", after }: { className?: string; after?: ReactNode }) {
  const pathname = usePathname();
  const summary = useContext(SummaryContext);
  const here = secaoExata(pathname);
  if (!here || here.hidden) return null;
  const tabs = ambienteDe(pathname).secoes.filter((secao) => !secao.hidden);
  if (tabs.length < 2) return null;
  return (
    <div className={`flex flex-wrap items-center justify-between gap-3 ${className}`}>
      <nav aria-label="Seções" className="no-bar -mx-1 max-w-full overflow-x-auto px-1">
        <div className="flex w-max items-center gap-1 rounded-[13px] border border-[var(--line-soft)] bg-[var(--panel)] p-1">
          {tabs.map((secao) => {
            const active = secaoAtiva(secao.href, pathname);
            const count = summary ? tabCount(secao.href, summary) : null;
            return (
              <Fragment key={secao.href}>
                {secao.group ? <span aria-hidden="true" className="mx-1 h-4 w-px bg-[var(--line)]" /> : null}
                <Link
                  href={secao.href}
                  aria-current={active ? "page" : undefined}
                  title={secao.key ? `${secao.label} (G ${secao.key.toUpperCase()})` : secao.label}
                  className={`flex h-[34px] items-center gap-2 whitespace-nowrap rounded-[9px] px-3.5 text-[13.5px] font-medium transition-[background-color,color,box-shadow] ${
                    active
                      ? "bg-[var(--raised)] text-[var(--foreground)] shadow-[0_1px_3px_rgba(0,0,0,0.12)]"
                      : "text-[var(--ink-soft)] hover:text-[var(--foreground)]"
                  }`}
                >
                  {secao.label}
                  {count ? <CountBadge count={count} /> : null}
                </Link>
              </Fragment>
            );
          })}
        </div>
      </nav>
      {after}
    </div>
  );
}
