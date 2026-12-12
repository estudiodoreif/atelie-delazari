"use client";

import { abrirGuia } from "@/painel/guia/eventos";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { AMBIENTES } from "@/painel/ui/ambientes";
import Icon, { type IconName } from "@/painel/ui/Icon";
import { Kbd, LABEL } from "@/painel/ui/PageHeader";
import type { Theme } from "@/painel/ui/sidebar";
import { buscarIndice } from "@/painel/acoes";
import { confere as matches } from "@/painel/formato";
import type { BuscaItem } from "@/painel/types";

// A busca (⌘K), do studio: produtos, pedidos e clientes pelo nome, as ações de criar, o tema e todas as
// seções. Setas para andar, Enter para abrir, Esc para fechar.

type Entry = { key: string; icon: IconName; title: string; context?: string; status?: string; run: () => void };
type Group = { label: string; entries: Entry[] };

const PER_GROUP = 6;

const KIND_ICON: Record<BuscaItem["kind"], IconName> = { produto: "grid_view", pedido: "view_kanban", cliente: "person" };

type PaletteProps = { onClose: () => void; onTheme: () => void; theme: Theme; onHelp: () => void };

export default function CommandPalette({ onClose, onTheme, theme, onHelp }: PaletteProps) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [index, setIndex] = useState<BuscaItem[] | null>(null);
  const [active, setActive] = useState(0);
  const list = useRef<HTMLDivElement>(null);
  const mounted = useSyncExternalStore(
    () => () => {},
    () => true,
    () => false,
  );

  useEffect(() => {
    buscarIndice()
      .then(setIndex)
      .catch(() => setIndex([]));
  }, []);

  useEffect(() => {
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = overflow;
    };
  }, []);

  const groups = useMemo<Group[]>(() => {
    const go = (href: string) => () => {
      onClose();
      router.push(href);
    };
    const actions: Entry[] = [
      { key: "novo-pedido", icon: "add" as IconName, title: "Novo pedido", run: go("/painel/pedidos/novo") },
      { key: "novo-produto", icon: "add" as IconName, title: "Novo produto", run: go("/painel/loja/novo") },
      { key: "novo-cliente", icon: "person_add" as IconName, title: "Novo cliente", run: go("/painel/clientes/novo") },
      { key: "lancar", icon: "receipt" as IconName, title: "Lançar nas Finanças", run: go("/painel/dinheiro?lancar=1") },
      {
        key: "theme",
        icon: (theme === "light" ? "dark_mode" : "light_mode") as IconName,
        title: theme === "light" ? "Tema escuro" : "Tema claro",
        run: () => (onClose(), onTheme()),
      },
      { key: "help", icon: "keyboard" as IconName, title: "Atalhos de teclado", context: "?", run: onHelp },
      { key: "guia-dica", icon: "description" as IconName, title: "Rever a dica desta tela", context: "Guia", run: () => (onClose(), abrirGuia({ tipo: "dica" })) },
      { key: "guia-boas-vindas", icon: "home" as IconName, title: "Rever as boas-vindas", context: "Guia", run: () => (onClose(), abrirGuia({ tipo: "boas-vindas" })) },
      { key: "guia-passos", icon: "checklist" as IconName, title: "Primeiros passos", context: "Guia", run: go("/painel#primeiros-passos") },
      { key: "guia-recomecar", icon: "history" as IconName, title: "Recomeçar o guia", context: "Guia", run: () => (onClose(), abrirGuia({ tipo: "recomecar" })) },
      { key: "conta", icon: "group" as IconName, title: "Sua conta", context: "Senha, tema, tutoriais", run: go("/painel/conta") },
      { key: "notas", icon: "description" as IconName, title: "Notas", context: "Pastas e notas", run: go("/painel/notas") },
      { key: "site", icon: "arrow_outward" as IconName, title: "Ver a loja", run: () => (onClose(), window.open("/", "_blank", "noreferrer")) },
    ].filter((entry) => matches(query, entry.title, entry.key === "theme" ? "tema aparencia escuro claro" : entry.key === "conta" ? "senha perfil configuracoes tutorial" : ""));

    const sections: Entry[] = AMBIENTES.flatMap((ambiente) =>
      ambiente.secoes.map((secao) => ({
        key: secao.href,
        icon: secao.icon,
        title: secao.label,
        context: secao.key ? `${ambiente.label} · G ${secao.key.toUpperCase()}` : ambiente.label,
        run: go(secao.href),
        words: `ir para ${ambiente.label}`,
      })),
    ).filter((entry) => matches(query, entry.title, entry.words));

    const found = (kind: BuscaItem["kind"], href: (id: number) => string) =>
      (index ?? [])
        .filter((item) => item.kind === kind && query.trim() && matches(query, item.title, item.context))
        .slice(0, PER_GROUP)
        .map<Entry>((item) => ({ key: `${kind}-${item.id}`, icon: KIND_ICON[kind], title: item.title, context: item.context, run: go(href(item.id)) }));

    return [
      { label: "Pedidos", entries: found("pedido", (id) => `/painel/pedidos?pedido=${id}`) },
      { label: "Produtos", entries: found("produto", (id) => `/painel/loja/${id}`) },
      { label: "Clientes", entries: found("cliente", (id) => `/painel/clientes/${id}`) },
      { label: "Ações", entries: actions },
      { label: "Ir para", entries: sections },
    ].filter((group) => group.entries.length);
  }, [index, query, onClose, onTheme, onHelp, theme, router]);

  const entries = groups.flatMap((group) => group.entries);
  const current = Math.min(active, Math.max(0, entries.length - 1));

  useEffect(() => {
    list.current?.querySelector<HTMLElement>(`[data-index="${current}"]`)?.scrollIntoView({ block: "nearest" });
  }, [current]);

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActive((current + 1) % Math.max(1, entries.length));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((current - 1 + entries.length) % Math.max(1, entries.length));
    } else if (e.key === "Enter") {
      e.preventDefault();
      entries[current]?.run();
    } else if (e.key === "Escape") {
      e.preventDefault();
      onClose();
    }
  };

  if (!mounted) return null;
  let position = -1;
  return createPortal(
    <div className="fixed inset-0 z-[70] flex items-start justify-center px-3 pt-[max(12vh,env(safe-area-inset-top))]">
      <div aria-hidden="true" onClick={onClose} className="peek-backdrop absolute inset-0 bg-[var(--overlay)]" />
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Buscar no painel"
        className="peek relative flex max-h-[min(600px,78vh)] w-full max-w-[640px] flex-col overflow-hidden rounded-[22px] bg-[var(--raised)] shadow-[0_24px_80px_rgba(0,0,0,0.22)] ring-1 ring-black/5"
      >
        <div className="flex items-center gap-3 px-5">
          <Icon name="search" className="size-6 text-[var(--ink-faint)]" />
          <input
            autoFocus
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setActive(0);
            }}
            onKeyDown={onKeyDown}
            placeholder="Buscar produto, pedido, cliente…"
            aria-label="Buscar"
            role="combobox"
            aria-expanded="true"
            aria-controls="palette-results"
            aria-activedescendant={entries[current] ? `palette-${entries[current].key}` : undefined}
            className="h-16 min-w-0 flex-1 bg-transparent text-[19px] font-normal tracking-[-0.01em] outline-none focus-visible:outline-none"
          />
          <Kbd className="hidden sm:inline-flex">esc</Kbd>
        </div>
        <div ref={list} id="palette-results" role="listbox" className="no-bar min-h-0 flex-1 overflow-y-auto bg-[var(--panel)] p-2">
          {index === null && query.trim() ? <p className="px-3 py-6 text-center text-[13px] text-[var(--ink-faint)]">Carregando…</p> : null}
          {groups.length === 0 && index !== null ? (
            <p className="px-3 py-8 text-center text-[13px] text-[var(--ink-faint)]">Nada encontrado para “{query}”.</p>
          ) : null}
          {groups.map((group) => (
            <div key={group.label} role="group" aria-label={group.label} className="pb-1">
              <p className={`px-3 pb-2 pt-3 ${LABEL} !text-[var(--ink-faint)]`}>{group.label}</p>
              {group.entries.map((entry) => {
                position += 1;
                const at = position;
                return (
                  <button
                    key={entry.key}
                    id={`palette-${entry.key}`}
                    type="button"
                    role="option"
                    aria-selected={at === current}
                    data-index={at}
                    onMouseMove={() => at !== current && setActive(at)}
                    onClick={entry.run}
                    className={`flex w-full items-center gap-3 rounded-[10px] px-3 py-2 text-left ${at === current ? "bg-[var(--hover)]" : ""}`}
                  >
                    <Icon name={entry.icon} className="size-5 text-[var(--ink-soft)]" />
                    <span className="min-w-0 flex-1 truncate text-[14px]">{entry.title}</span>
                    
                    {entry.context ? <span className="max-w-[45%] flex-none truncate text-[12px] tabular-nums text-[var(--ink-faint)]">{entry.context}</span> : null}
                    {at === current ? <Icon name="keyboard_return" className="size-4 text-[var(--ink-faint)]" /> : null}
                  </button>
                );
              })}
            </div>
          ))}
        </div>
        <div className="hidden items-center gap-4 bg-[var(--panel)] px-5 py-3 text-[11.5px] font-medium text-[var(--ink-faint)] sm:flex">
          <span>↑ ↓ para navegar</span>
          <span>↵ para abrir</span>
          <span>esc para fechar</span>
        </div>
      </div>
    </div>,
    document.body,
  );
}
