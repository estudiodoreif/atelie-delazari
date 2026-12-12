"use client";

import Link from "next/link";
import NotesTree from "@/painel/notas/NotesTree";
import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { AMBIENTES, ambienteDe, secaoExata, TODAS_AS_SECOES, AMBIENTE_ACTION, TROCAR_TEMA, paginaSolta } from "@/painel/ui/ambientes";
import { PAINEL } from "@/painel/painel.config";
import CommandPalette from "@/painel/ui/CommandPalette";
import { STUDIO_CHANGED } from "@/painel/ui/events";
import Icon from "@/painel/ui/Icon";
import { PRIMARY } from "@/painel/ui/PageHeader";
import PlaceIcon, { PlaceIconDefs } from "@/painel/ui/PlaceIcon";
import { CountBadge, placeCount, SummaryContext } from "@/painel/ui/PlaceTabs";
import Shortcuts from "@/painel/ui/Shortcuts";
import { SIDEBAR_COOKIE, THEME_COOKIE, type Theme } from "@/painel/ui/sidebar";
import { ToastProvider } from "@/painel/ui/Toasts";
import { buscarResumo as fetchSidebarSummary } from "@/painel/acoes";
import { signOut } from "@/painel/session-actions";
import type { SidebarSummary } from "@/painel/types";

// O quadro do painel, trazido do studio (gustavo-reif) com a marca do painel.config.ts no lugar do
// monograma e sem o bloco de notas. Fora isso, igual ao original:
//
// The studio's frame: a sidebar on the left, collapsible to a rail of icons on a computer; on a phone, the
// places as tabs at the bottom and the sidebar in a drawer. The search (⌘K), the theme and the keyboard
// shortcuts live here too.
//
// v4 (09/12/2026, the prototype "Studio — novo sistema"): five places in the sidebar instead of four
// ambientes and their sections; each place's sections are tabs on its pages (PlaceTabs). The page sits on a
// white panel with a hairline edge, under a top bar with where you are and the place's main action.

/** O logo da marca (painel.config.ts), invertido no tema escuro quando a marca pede. */
function Marca({ className }: { className: string }) {
  return (
    <img
      src={PAINEL.marca.logo}
      alt=""
      className={`${className} object-contain ${PAINEL.marca.logoInverteNoEscuro ? "[[data-theme=dark]_&]:invert" : ""}`}
    />
  );
}

const isMacSnapshot = () => /Mac|iPhone|iPad/.test(navigator.platform);

/** "⌘K" on a Mac, "Ctrl K" elsewhere (the server renders the Mac's, the browser corrects it). */
function useShortcutLabel() {
  const mac = useSyncExternalStore(
    () => () => {},
    isMacSnapshot,
    () => true,
  );
  return mac ? "⌘K" : "Ctrl K";
}

type SidebarProps = {
  summary: SidebarSummary;
  email: string;
  nome: string;
  collapsed: boolean;
  theme: Theme;
  onSearch: () => void;
  onTheme: () => void;
  // Only the computer's sidebar collapses; the phone's drawer closes instead.
  onToggle?: () => void;
  onClose?: () => void;
};

/**
 * The sidebar (v4, 09/12/2026, from the prototype): the monogram, the search, the five places with their
 * two-layer icons and what waits in each, the clients with work under way, and the account at the foot.
 */
function Sidebar({ summary, email, nome, collapsed, theme, onSearch, onTheme, onToggle, onClose }: SidebarProps) {
  const pathname = usePathname();
  const current = ambienteDe(pathname);
  const shortcut = useShortcutLabel();
  // Keyboard hints only where there's a keyboard (not in the phone's drawer).
  const hints = !onClose;
  const row = `flex items-center gap-3 rounded-[11px] transition-colors ${collapsed ? "size-10 justify-center" : "h-[42px] px-2.5"}`;

  return (
    <div className="flex h-full flex-col px-3.5 pb-4 pt-[max(1.1rem,env(safe-area-inset-top))]">
      <div className={`flex h-9 items-center ${collapsed ? "justify-center" : "gap-2.5 pl-1.5"}`}>
        <Link href={PAINEL.base} aria-label={`${PAINEL.marca.nome} — hoje`} className="flex items-center gap-2.5">
          <Marca className="h-[26px] w-[26px] flex-none" />
          {collapsed ? null : <span className="serif text-[19px] uppercase leading-none tracking-[0.04em]">{PAINEL.marca.nome}</span>}
        </Link>
        {onToggle && !collapsed ? (
          <button
            type="button"
            onClick={onToggle}
            aria-label="Recolher a barra lateral"
            title="Recolher (⌘\)"
            className="ml-auto flex size-8 items-center justify-center rounded-[9px] text-[var(--ink-faint)] hover:bg-[var(--pill)] hover:text-[var(--foreground)]"
          >
            <Icon name="left_panel_close" className="size-[18px]" />
          </button>
        ) : null}
        {onClose ? (
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar o menu"
            className="ml-auto flex size-10 items-center justify-center rounded-[10px] text-[var(--ink-soft)] hover:bg-[var(--pill)]"
          >
            <Icon name="close" className="size-6" />
          </button>
        ) : null}
      </div>

      <button
        type="button"
        onClick={onSearch}
        data-tour="busca"
        title={`Buscar (${shortcut})`}
        aria-label={collapsed ? "Buscar" : undefined}
        className={`mt-5 flex items-center gap-2.5 rounded-[10px] border border-[var(--line)] text-[14px] text-[var(--ink-faint)] transition-colors hover:text-[var(--foreground)] ${
          collapsed ? "mx-auto size-10 justify-center" : "h-[38px] px-2.5"
        }`}
      >
        <Icon name="search" className="size-[18px] flex-none" />
        {collapsed ? null : (
          <>
            Buscar
            {hints ? (
              <kbd className="ml-auto rounded-[6px] border border-[var(--line)] px-1.5 py-px font-mono text-[11px] text-[var(--ink-faint)]">{shortcut}</kbd>
            ) : null}
          </>
        )}
      </button>

      <nav aria-label="Lugares" className={`mt-5 flex flex-col gap-0.5 ${collapsed ? "items-center" : ""}`}>
        {AMBIENTES.map((place) => {
          const active = place.id === current.id && !paginaSolta(pathname);
          const count = placeCount(place.id, summary);
          return (
            <Link
              key={place.id}
              href={place.home}
              aria-current={active ? "page" : undefined}
              title={place.label}
              aria-label={collapsed ? place.label : undefined}
              className={`relative ${row} text-[14.5px] font-medium ${
                active ? "bg-[var(--hover)] text-[var(--foreground)]" : "text-[var(--ink-soft)] hover:bg-[var(--pill)] hover:text-[var(--foreground)]"
              }`}
            >
              <PlaceIcon name={place.icon} className="size-[22px]" />
              {collapsed ? (
                count ? (
                  <span
                    aria-hidden="true"
                    className={`absolute right-1.5 top-1.5 size-1.5 rounded-full ${
                      count.tone === "late" ? "bg-[var(--late)]" : count.tone === "accent" ? "bg-[var(--accent)]" : "bg-[var(--ink-faint)]"
                    }`}
                  />
                ) : null
              ) : (
                <>
                  {place.label}
                  {count ? <CountBadge count={count} className="ml-auto" /> : null}
                </>
              )}
            </Link>
          );
        })}
      </nav>

      {collapsed ? <div className="flex-1" /> : <NotesTree notes={summary.notes} onNavigate={onClose} />}

      <div className={`flex flex-col gap-1 pt-4 ${collapsed ? "items-center" : ""}`}>
        {onToggle && collapsed ? (
          <button
            type="button"
            onClick={onToggle}
            aria-label="Abrir a barra lateral"
            title="Abrir (⌘\)"
            className={`${row} text-[var(--ink-faint)] hover:bg-[var(--pill)] hover:text-[var(--foreground)]`}
          >
            <Icon name="left_panel_open" className="size-[18px]" />
          </button>
        ) : null}
        <button
          type="button"
          onClick={onTheme}
          aria-label={collapsed ? (theme === "light" ? "Tema escuro" : "Tema claro") : undefined}
          title={theme === "light" ? "Tema escuro" : "Tema claro"}
          className={`${row} text-[14px] text-[var(--ink-soft)] hover:bg-[var(--pill)] hover:text-[var(--foreground)]`}
        >
          <Icon name={theme === "light" ? "dark_mode" : "light_mode"} className="size-[19px]" />
          {collapsed ? null : theme === "light" ? "Tema escuro" : "Tema claro"}
        </button>
        <div className={`mt-2 flex items-center gap-2.5 border-t border-[var(--line-soft)] pt-3 ${collapsed ? "flex-col" : "px-1"}`}>
          <Link
            href="/painel/conta"
            onClick={onClose}
            title="Sua conta"
            data-tour="conta"
            className={`flex min-w-0 items-center gap-2.5 rounded-[10px] p-0.5 hover:bg-[var(--pill)] ${collapsed ? "" : "flex-1 pr-2"}`}
          >
            <span
              aria-hidden="true"
              className="flex size-8 flex-none items-center justify-center rounded-full bg-[var(--hover)] text-[12px] font-semibold text-[var(--foreground)]"
            >
              {(nome || email).slice(0, 2).toUpperCase()}
            </span>
            {collapsed ? (
              <span className="sr-only">Sua conta</span>
            ) : (
              <span className="flex min-w-0 flex-1 flex-col leading-tight">
                <span className="truncate text-[13.5px] font-medium">{nome || PAINEL.marca.nome}</span>
                <span className="truncate text-[12px] text-[var(--ink-faint)]">{email}</span>
              </span>
            )}
          </Link>
          <form action={signOut}>
            <button
              type="submit"
              aria-label="Sair"
              title="Sair"
              className="flex size-8 items-center justify-center rounded-[9px] text-[var(--ink-faint)] hover:bg-[var(--pill)] hover:text-[var(--foreground)]"
            >
              <Icon name="logout" className="size-[18px]" />
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}

/**
 * The top of the page's panel: where you are (the place, then the tab or page) on the left, the place's
 * main action on the right. On a phone the same strip holds the monogram (it opens the menu) and search.
 */
function TopBar({ onAction, onSearch, onMenu, shortcut }: { onAction: () => void; onSearch: () => void; onMenu: () => void; shortcut: string }) {
  const pathname = usePathname();
  const place = ambienteDe(pathname);
  const tab = secaoExata(pathname);
  // The place's own first tab needs no second crumb; a page that is no tab (a client) says "Detalhe".
  const solta = paginaSolta(pathname);
  const here = solta ? (pathname === solta.prefixo ? null : solta.detalhe) : tab ? (tab.label === place.label ? null : tab.label) : "Detalhe";
  return (
    <div className="sticky top-0 z-30 flex h-14 flex-none items-center gap-3 border-b border-[var(--line-soft)] bg-[var(--background)]/90 px-3 backdrop-blur-xl lg:h-[60px] lg:rounded-t-[18px] lg:px-7">
      <button type="button" onClick={onMenu} aria-label="Abrir o menu" className="flex h-10 flex-none items-center px-1.5 lg:hidden">
        <Marca className="h-[24px] w-[24px]" />
      </button>
      <div className="flex min-w-0 flex-1 items-center gap-3 text-[13.5px] text-[var(--ink-faint)]">
        <Link href={solta ? solta.prefixo : place.home} className={`truncate hover:text-[var(--foreground)] ${here ? "" : "text-[var(--foreground)]"}`}>
          {solta ? solta.label : place.label}
        </Link>
        {here ? (
          <>
            <span aria-hidden="true" className="text-[var(--line)]">
              /
            </span>
            <span className="truncate text-[var(--foreground)]">{here}</span>
          </>
        ) : null}
      </div>
      <button
        type="button"
        onClick={onSearch}
        data-tour="busca"
        aria-label={`Buscar (${shortcut})`}
        className="flex size-10 flex-none items-center justify-center rounded-[10px] hover:bg-[var(--pill)] lg:hidden"
      >
        <Icon name="search" className="size-6" />
      </button>
      {place.action.href === pathname || solta ? null : (
        <span className="hidden lg:block">
          <button type="button" data-tour="acao" onClick={onAction} title={`${place.action.label} (N)`} className={PRIMARY}>
            <Icon name={place.action.icon} className="size-[18px]" />
            {place.action.label}
          </button>
        </span>
      )}
    </div>
  );
}

/**
 * The phone's tabs: the five places in equal parts on a glass pill (.barra-vidro), and beside it, on its own
 * round glass button, the place's main action, so the pill stays balanced around its middle.
 */
function TabBar({ onAction }: { onAction: () => void }) {
  const pathname = usePathname();
  const current = ambienteDe(pathname);
  return (
    <div className="fixed inset-x-3 bottom-[var(--barra-base)] z-40 mx-auto flex max-w-md items-center gap-2 lg:hidden">
      <nav aria-label="Lugares" className="barra-vidro grid min-w-0 flex-1 grid-cols-5 rounded-full p-[5px]">
        {AMBIENTES.map((place) => {
          const active = place.id === current.id && !paginaSolta(pathname);
          return (
            <Link
              key={place.id}
              href={place.home}
              aria-current={active ? "page" : undefined}
              className={`flex h-[52px] min-w-0 flex-col items-center justify-center gap-0.5 rounded-full text-[10px] font-medium transition-colors active:scale-95 ${
                active ? "bg-[var(--pill)] text-[var(--foreground)]" : "text-[var(--ink-faint)]"
              }`}
            >
              <PlaceIcon name={place.icon} className="size-6" />
              <span className="max-w-full truncate px-0.5">{place.label}</span>
            </Link>
          );
        })}
      </nav>
      <button
        type="button"
        onClick={onAction}
        aria-label={current.action.label}
        className="flex size-[62px] flex-none items-center justify-center rounded-full bg-[var(--foreground)] text-[var(--background)] shadow-[0_8px_24px_rgba(0,0,0,0.18)] active:scale-95"
      >
        <Icon name="add" className="size-7" />
      </button>
    </div>
  );
}

type ShellProps = { email: string; nome: string; collapsed: boolean; theme: Theme; summary: SidebarSummary; children: ReactNode };

const editing = (target: EventTarget | null) =>
  target instanceof HTMLElement && (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName));

export default function Shell({ email, nome, collapsed: initialCollapsed, theme: initialTheme, summary: initialSummary, children }: ShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [collapsed, setCollapsed] = useState(initialCollapsed);
  const [theme, setTheme] = useState<Theme>(initialTheme);
  const [summary, setSummary] = useState(initialSummary);
  const [drawer, setDrawer] = useState(false);
  const [palette, setPalette] = useState(false);
  const [help, setHelp] = useState(false);
  const shortcut = useShortcutLabel();

  // The drawer closes once a link inside it has taken effect.
  const [lastPath, setLastPath] = useState(pathname);
  if (pathname !== lastPath) {
    setLastPath(pathname);
    setDrawer(false);
  }

  const toggle = useCallback(() => {
    setCollapsed((current) => {
      const next = !current;
      // Read by the layout on the server, so the next visit starts the way it was left (no jump).
      document.cookie = `${SIDEBAR_COOKIE}=${next ? "closed" : "open"}; path=/painel; max-age=31536000; samesite=lax`;
      return next;
    });
  }, []);

  const applyTheme = useCallback((next: Theme) => {
    document.documentElement.dataset.theme = next;
    // The root layout reads it, so every screen (and the sign-in) opens in the chosen theme.
    document.cookie = `${THEME_COOKIE}=${next}; path=/painel; max-age=31536000; samesite=lax`;
    setTheme(next);
  }, []);
  const toggleTheme = useCallback(() => applyTheme(document.documentElement.dataset.theme === "dark" ? "light" : "dark"), [applyTheme]);
  useEffect(() => {
    const ouvir = (e: Event) => applyTheme((e as CustomEvent<Theme>).detail === "dark" ? "dark" : "light");
    window.addEventListener(TROCAR_TEMA, ouvir);
    return () => window.removeEventListener(TROCAR_TEMA, ouvir);
  }, [applyTheme]);

  // A ação principal do lugar: primeiro pergunta à tela aberta (AMBIENTE_ACTION; o Dinheiro abre o Lançar ali
  // mesmo); se ninguém atende, vai à página da ação (painel.config.ts).
  const action = useCallback(() => {
    setDrawer(false);
    setPalette(false);
    const lugar = ambienteDe(window.location.pathname);
    const atendida = !window.dispatchEvent(new CustomEvent(AMBIENTE_ACTION, { cancelable: true, detail: lugar.id }));
    if (!atendida) router.push(lugar.action.href);
  }, [router]);

  // The sidebar's counts follow the work: after any save (a little after, to let a burst of them settle)
  // and on every screen change.
  const refresh = useRef<ReturnType<typeof setTimeout> | null>(null);
  const scheduleRefresh = useCallback(() => {
    if (refresh.current) clearTimeout(refresh.current);
    refresh.current = setTimeout(() => {
      fetchSidebarSummary()
        .then(setSummary)
        .catch(() => undefined);
    }, 400);
  }, []);
  useEffect(() => {
    window.addEventListener(STUDIO_CHANGED, scheduleRefresh);
    return () => window.removeEventListener(STUDIO_CHANGED, scheduleRefresh);
  }, [scheduleRefresh]);
  const firstPath = useRef(true);
  useEffect(() => {
    if (firstPath.current) {
      firstPath.current = false;
      return;
    }
    scheduleRefresh();
  }, [pathname, scheduleRefresh]);

  // Global keys: ⌘K search, ⌘\ sidebar, N new task, ? the list of shortcuts, and "G then a letter" to go
  // to a section (G I, G Q, G C, G P), like Linear and GitHub.
  const pendingG = useRef(0);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const mod = e.metaKey || e.ctrlKey;
      const free = !mod && !e.altKey && !editing(e.target) && !document.querySelector('[role="dialog"]');
      const key = e.key.toLowerCase();
      if (e.key === "Escape") {
        setDrawer(false);
      } else if (mod && key === "k") {
        e.preventDefault();
        setPalette((open) => !open);
      } else if (mod && e.key === "\\") {
        e.preventDefault();
        toggle();
      } else if (free && pendingG.current > Date.now()) {
        pendingG.current = 0;
        const secao = TODAS_AS_SECOES.find((n) => n.key === key);
        if (secao) {
          e.preventDefault();
          router.push(secao.href);
        }
      } else if (free && key === "g") {
        pendingG.current = Date.now() + 900;
      } else if (free && key === "n") {
        e.preventDefault();
        action();
      } else if (free && (e.key === "?" || (e.key === "/" && e.shiftKey))) {
        e.preventDefault();
        setHelp(true);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [toggle, action, router]);

  const search = () => {
    setDrawer(false);
    setPalette(true);
  };
  const sidebar = { summary, email, nome, theme, onSearch: search, onTheme: toggleTheme };

  return (
    <ToastProvider>
      <SummaryContext.Provider value={summary}>
        <PlaceIconDefs />
        <div className="flex min-h-svh bg-[var(--app)]">
          <aside
            aria-label="Barra lateral"
            className={`sticky top-0 hidden h-svh flex-none bg-[var(--sidebar)] transition-[width] duration-200 lg:block ${collapsed ? "w-[72px]" : "w-[256px]"}`}
          >
            <Sidebar {...sidebar} collapsed={collapsed} onToggle={toggle} />
          </aside>

          <div className="flex min-w-0 flex-1 flex-col pb-[calc(var(--acima-da-barra)+12px)] lg:py-2 lg:pr-2">
            <div className="flex min-w-0 flex-1 flex-col bg-[var(--background)] lg:rounded-[18px] lg:border lg:border-[var(--line-soft)]">
              <TopBar onAction={action} onSearch={search} onMenu={() => setDrawer(true)} shortcut={shortcut} />
              {children}
            </div>
          </div>
        </div>

        <TabBar onAction={action} />

        {drawer ? (
          <div className="fixed inset-0 z-[60] lg:hidden">
            <div aria-hidden="true" onClick={() => setDrawer(false)} className="peek-backdrop absolute inset-0 bg-[var(--overlay)]" />
            <div
              role="dialog"
              aria-modal="true"
              aria-label="Menu"
              className="drawer absolute inset-y-0 left-0 w-[86vw] max-w-[320px] rounded-r-[22px] bg-[var(--sidebar)] shadow-[0_0_40px_rgba(0,0,0,0.18)]"
            >
              <Sidebar {...sidebar} collapsed={false} onClose={() => setDrawer(false)} />
            </div>
          </div>
        ) : null}

      {palette ? (
        <CommandPalette
          onClose={() => setPalette(false)}
          onTheme={toggleTheme}
          theme={theme}
          onHelp={() => {
            setPalette(false);
            setHelp(true);
          }}
        />
      ) : null}
        {help ? <Shortcuts onClose={() => setHelp(false)} /> : null}
      </SummaryContext.Provider>
    </ToastProvider>
  );
}
