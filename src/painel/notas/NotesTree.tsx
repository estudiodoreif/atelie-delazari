"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState, type DragEvent, type ReactNode } from "react";
import { emitChange } from "@/painel/ui/events";
import Icon, { type IconName } from "@/painel/ui/Icon";
import { useToast } from "@/painel/ui/Toasts";
import { createNote, deleteNote, updateNote } from "@/painel/notas/acoes";
import type { NoteItem } from "@/painel/types";

// Notas (09/12/2026): the notepad in the sidebar, in place of "Em andamento". Folders open and close (and
// stay as they were left), notes open on their own page. New notes and folders from the header or from a
// folder's own "+"; drag a note or a folder onto a folder to move it there, or onto "Notas" to take it out.

const OPEN_KEY = "painel:notas:abertas";
const DRAG_TYPE = "application/x-painel-nota";

export const noteHref = (id: number) => `/painel/notas/${id}`;

const byTitle = (a: NoteItem, b: NoteItem) =>
  a.kind !== b.kind ? (a.kind === "folder" ? -1 : 1) : (a.title || "Sem título").localeCompare(b.title || "Sem título", "pt-BR", { sensitivity: "base" });

/** The folders a note sits in, from the outermost. */
export function folderPath(items: NoteItem[], parent: number | null) {
  const byId = new Map(items.map((item) => [item.id, item]));
  const path: NoteItem[] = [];
  for (let at = parent, steps = 0; at && steps < 100; steps++) {
    const folder = byId.get(at);
    if (!folder) break;
    path.unshift(folder);
    at = folder.parent;
  }
  return path;
}

type Menu = { item: NoteItem; x: number; y: number };

function MenuButton({ icon, children, onClick, danger }: { icon: IconName; children: ReactNode; onClick: () => void; danger?: boolean }) {
  return (
    <button
      type="button"
      role="menuitem"
      onClick={onClick}
      className={`flex w-full items-center gap-2.5 rounded-[8px] px-2.5 py-1.5 text-left text-[13.5px] hover:bg-[var(--hover)] ${danger ? "text-[var(--late)]" : ""}`}
    >
      <Icon name={icon} className="size-[18px] flex-none" />
      {children}
    </button>
  );
}

export default function NotesTree({ notes, onNavigate }: { notes: NoteItem[]; onNavigate?: () => void }) {
  const pathname = usePathname();
  const router = useRouter();
  const toast = useToast();
  const [items, setItems] = useState(notes);
  const [seen, setSeen] = useState(notes);
  if (seen !== notes) {
    setSeen(notes);
    setItems(notes);
  }
  const [open, setOpen] = useState<Set<number>>(new Set());
  const [renaming, setRenaming] = useState<number | null>(null);
  const [menu, setMenu] = useState<Menu | null>(null);
  const [dropOn, setDropOn] = useState<number | "root" | null>(null);
  const loaded = useRef(false);

  // The open folders, as they were left on this computer.
  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(OPEN_KEY) ?? "[]");
      // eslint-disable-next-line react-hooks/set-state-in-effect -- localStorage only exists in the browser
      if (Array.isArray(saved)) setOpen(new Set(saved.filter((id) => typeof id === "number")));
    } catch {}
    loaded.current = true;
  }, []);
  useEffect(() => {
    if (loaded.current) localStorage.setItem(OPEN_KEY, JSON.stringify([...open]));
  }, [open]);

  // The note on screen shows inside its folders, opened.
  const current = Number(pathname.match(/^\/painel\/notas\/(\d+)/)?.[1]) || null;
  useEffect(() => {
    if (!current) return;
    const note = items.find((item) => item.id === current);
    const path = note ? folderPath(items, note.parent) : [];
    // eslint-disable-next-line react-hooks/set-state-in-effect -- follows the route
    if (path.some((folder) => !open.has(folder.id))) setOpen((o) => new Set([...o, ...path.map((folder) => folder.id)]));
  }, [current, items, open]);

  useEffect(() => {
    if (!menu) return;
    const close = (e: Event) => {
      if (e instanceof KeyboardEvent && e.key !== "Escape") return;
      setMenu(null);
    };
    window.addEventListener("keydown", close);
    window.addEventListener("resize", close);
    return () => {
      window.removeEventListener("keydown", close);
      window.removeEventListener("resize", close);
    };
  }, [menu]);

  const failed = (text: string) => () => toast({ text, tone: "error" });

  // One at a time: a second click (or Enter on the same button) while the first is on its way does nothing.
  const creating = useRef(false);
  async function create(kind: "note" | "folder", parent: number | null = null) {
    setMenu(null);
    if (creating.current) return;
    creating.current = true;
    try {
      const item = await createNote({ kind, parent });
      setItems((list) => [...list, item]);
      if (parent) setOpen((o) => new Set([...o, parent]));
      emitChange();
      if (kind === "folder") setRenaming(item.id);
      else {
        router.push(noteHref(item.id));
        onNavigate?.();
      }
    } catch {
      failed(kind === "folder" ? "Não foi possível criar a pasta." : "Não foi possível criar a nota.")();
    } finally {
      creating.current = false;
    }
  }

  function rename(item: NoteItem, title: string) {
    setRenaming(null);
    const next = title.trim();
    if (next === item.title || (!next && item.kind === "folder")) return;
    setItems((list) => list.map((i) => (i.id === item.id ? { ...i, title: next } : i)));
    updateNote(item.id, { title: next }).then(emitChange, failed("Não foi possível renomear."));
  }

  function move(id: number, parent: number | null) {
    const item = items.find((i) => i.id === id);
    if (!item || item.parent === parent || id === parent) return;
    // Not into itself, nor into one of its own folders.
    if (parent && folderPath(items, parent).some((folder) => folder.id === id)) return;
    setItems((list) => list.map((i) => (i.id === id ? { ...i, parent } : i)));
    if (parent) setOpen((o) => new Set([...o, parent]));
    updateNote(id, { parent }).then(emitChange, failed("Não foi possível mover."));
  }

  function remove(item: NoteItem) {
    setMenu(null);
    const name = item.title || "Sem título";
    const ask =
      item.kind === "folder"
        ? `Apagar a pasta “${name}”? O que está dentro dela fica, um nível acima.`
        : `Apagar a nota “${name}”? Não dá para desfazer.`;
    if (!window.confirm(ask)) return;
    setItems((list) => list.filter((i) => i.id !== item.id).map((i) => (i.parent === item.id ? { ...i, parent: item.parent } : i)));
    if (item.id === current) router.push("/painel/notas");
    deleteNote(item.id).then(emitChange, failed("Não foi possível apagar."));
  }

  const dragProps = (item: NoteItem) => ({
    draggable: renaming !== item.id,
    onDragStart: (e: DragEvent) => {
      e.dataTransfer.setData(DRAG_TYPE, String(item.id));
      e.dataTransfer.effectAllowed = "move";
    },
    onDragEnd: () => setDropOn(null),
  });

  const dropProps = (target: number | "root") => ({
    onDragOver: (e: DragEvent) => {
      if (!e.dataTransfer.types.includes(DRAG_TYPE)) return;
      e.preventDefault();
      e.stopPropagation();
      e.dataTransfer.dropEffect = "move";
      if (dropOn !== target) setDropOn(target);
    },
    onDragLeave: (e: DragEvent) => {
      if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setDropOn((d) => (d === target ? null : d));
    },
    onDrop: (e: DragEvent) => {
      e.preventDefault();
      e.stopPropagation();
      setDropOn(null);
      const id = Number(e.dataTransfer.getData(DRAG_TYPE));
      if (id) move(id, target === "root" ? null : target);
    },
  });

  const openMenu = (item: NoteItem, button: HTMLElement) => {
    const rect = button.getBoundingClientRect();
    setMenu({ item, x: Math.min(rect.left, window.innerWidth - 220), y: Math.min(rect.bottom + 4, window.innerHeight - 200) });
  };

  const ROW = "group relative flex h-9 items-center gap-2 rounded-[10px] pr-1 text-[14px] transition-colors";
  const QUIET = "text-[var(--ink-soft)] hover:bg-[var(--pill)] hover:text-[var(--foreground)]";
  const SMALL = "flex size-7 flex-none items-center justify-center rounded-[7px] text-[var(--ink-faint)] hover:bg-[var(--hover)] hover:text-[var(--foreground)]";

  function title(item: NoteItem) {
    if (renaming === item.id) {
      return (
        <input
          autoFocus
          defaultValue={item.title}
          aria-label={item.kind === "folder" ? "Nome da pasta" : "Título da nota"}
          onFocus={(e) => e.currentTarget.select()}
          onBlur={(e) => rename(item, e.currentTarget.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") e.currentTarget.blur();
            if (e.key === "Escape") setRenaming(null);
          }}
          className="h-7 min-w-0 flex-1 rounded-[7px] bg-[var(--raised)] px-1.5 text-[14px] text-[var(--foreground)] outline-none ring-1 ring-[var(--accent)]"
        />
      );
    }
    return <span className={`min-w-0 flex-1 truncate ${item.title ? "" : "text-[var(--ink-faint)]"}`}>{item.title || "Sem título"}</span>;
  }

  function branch(parent: number | null, depth: number): ReactNode {
    const children = items.filter((item) => item.parent === parent).sort(byTitle);
    if (!children.length) {
      return depth ? (
        <p className="py-1 text-[12.5px] text-[var(--ink-faint)]" style={{ paddingLeft: 12 + depth * 14 + 26 }}>
          Vazia
        </p>
      ) : null;
    }
    return (
      <ul className="flex flex-col gap-0.5">
        {children.map((item) => {
          const indent = { paddingLeft: 8 + depth * 14 };
          const more = (
            <button
              type="button"
              aria-label={`Opções de ${item.title || "Sem título"}`}
              aria-haspopup="menu"
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                openMenu(item, e.currentTarget);
              }}
              className={`${SMALL} opacity-0 group-hover:opacity-100 focus-visible:opacity-100 ${menu?.item.id === item.id ? "opacity-100" : ""}`}
            >
              <Icon name="more_horiz" className="size-[18px]" />
            </button>
          );
          if (item.kind === "folder") {
            const isOpen = open.has(item.id);
            return (
              <li key={item.id} {...dropProps(item.id)}>
                <div
                  {...dragProps(item)}
                  className={`${ROW} ${dropOn === item.id ? "bg-[var(--accent-soft)] text-[var(--foreground)] ring-1 ring-[var(--accent)]" : QUIET}`}
                  style={indent}
                >
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    onClick={() => setOpen((o) => (o.has(item.id) ? new Set([...o].filter((id) => id !== item.id)) : new Set([...o, item.id])))}
                    onDoubleClick={() => setRenaming(item.id)}
                    className="flex h-full min-w-0 flex-1 items-center gap-2 text-left"
                  >
                    <Icon name={isOpen ? "folder_open" : "folder"} className="size-[18px] flex-none text-[var(--ink-faint)]" />
                    {renaming === item.id ? null : title(item)}
                  </button>
                  {renaming === item.id ? title(item) : null}
                  <button
                    type="button"
                    aria-label={`Nova nota em ${item.title}`}
                    title="Nova nota aqui"
                    onClick={() => create("note", item.id)}
                    className={`${SMALL} opacity-0 group-hover:opacity-100 focus-visible:opacity-100`}
                  >
                    <Icon name="add" className="size-[18px]" />
                  </button>
                  {more}
                </div>
                {isOpen ? branch(item.id, depth + 1) : null}
              </li>
            );
          }
          const active = item.id === current;
          return (
            <li key={item.id}>
              <div
                {...dragProps(item)}
                className={`${ROW} ${active ? "bg-[var(--hover)] text-[var(--foreground)]" : QUIET}`}
                style={indent}
              >
                {renaming === item.id ? (
                  <>
                    <Icon name="description" className="size-[18px] flex-none text-[var(--ink-faint)]" />
                    {title(item)}
                  </>
                ) : (
                  <Link
                    href={noteHref(item.id)}
                    onClick={onNavigate}
                    aria-current={active ? "page" : undefined}
                    className="flex h-full min-w-0 flex-1 items-center gap-2"
                  >
                    <Icon name="description" className="size-[18px] flex-none text-[var(--ink-faint)]" />
                    {title(item)}
                  </Link>
                )}
                {more}
              </div>
            </li>
          );
        })}
      </ul>
    );
  }

  return (
    <section aria-labelledby="sidebar-notes" className="mt-7 flex min-h-0 flex-1 flex-col">
      <div
        {...dropProps("root")}
        className={`flex items-center gap-1 rounded-[10px] pb-1.5 pl-2.5 pr-1 ${dropOn === "root" ? "bg-[var(--accent-soft)] ring-1 ring-[var(--accent)]" : ""}`}
      >
        <Link id="sidebar-notes" href="/painel/notas" onClick={onNavigate} className="flex-1 text-[12px] font-medium text-[var(--ink-faint)] hover:text-[var(--foreground)]">
          Notas
        </Link>
        <button type="button" aria-label="Nova pasta" title="Nova pasta" onClick={() => create("folder")} className={SMALL}>
          <Icon name="create_new_folder" className="size-[18px]" />
        </button>
        <button type="button" aria-label="Nova nota" title="Nova nota" onClick={() => create("note")} className={SMALL}>
          <Icon name="add" className="size-[18px]" />
        </button>
      </div>
      <div className="no-bar min-h-0 flex-1 overflow-y-auto pb-2" {...dropProps("root")}>
        {items.length ? (
          branch(null, 0)
        ) : (
          <button
            type="button"
            onClick={() => create("note")}
            className="flex h-9 w-full items-center gap-2 rounded-[10px] px-2.5 text-left text-[13.5px] text-[var(--ink-faint)] hover:bg-[var(--pill)] hover:text-[var(--foreground)]"
          >
            <Icon name="note_add" className="size-[18px]" />
            Escrever a primeira nota
          </button>
        )}
      </div>

      {menu ? (
        <>
          <div className="fixed inset-0 z-[70]" onClick={() => setMenu(null)} onContextMenu={(e) => (e.preventDefault(), setMenu(null))} />
          <div
            role="menu"
            className="fixed z-[71] w-[208px] rounded-[12px] bg-[var(--raised)] p-1 shadow-[0_12px_40px_rgba(0,0,0,0.16)] ring-1 ring-[var(--line)]"
            style={{ left: menu.x, top: menu.y }}
          >
            {menu.item.kind === "folder" ? (
              <>
                <MenuButton icon="note_add" onClick={() => create("note", menu.item.id)}>
                  Nova nota aqui
                </MenuButton>
                <MenuButton icon="create_new_folder" onClick={() => create("folder", menu.item.id)}>
                  Nova pasta aqui
                </MenuButton>
              </>
            ) : null}
            <MenuButton
              icon="edit"
              onClick={() => {
                setRenaming(menu.item.id);
                setMenu(null);
              }}
            >
              Renomear
            </MenuButton>
            {menu.item.parent ? (
              <MenuButton
                icon="drive_file_move"
                onClick={() => {
                  move(menu.item.id, null);
                  setMenu(null);
                }}
              >
                Tirar da pasta
              </MenuButton>
            ) : null}
            <MenuButton icon="delete" danger onClick={() => remove(menu.item)}>
              Apagar
            </MenuButton>
          </div>
        </>
      ) : null}
    </section>
  );
}
