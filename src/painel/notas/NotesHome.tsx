"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { emitChange, STUDIO_CHANGED } from "@/painel/ui/events";
import Icon from "@/painel/ui/Icon";
import { folderPath, noteHref } from "@/painel/notas/NotesTree";
import { PRIMARY, SECONDARY } from "@/painel/ui/PageHeader";
import { useToast } from "@/painel/ui/Toasts";
import { Empty } from "@/painel/ui/ui";
import { createNote } from "@/painel/notas/acoes";
import type { NoteItem } from "@/painel/types";

// Notas (09/12/2026): every note at once, grouped by folder (the loose ones first). The sidebar's tree is
// where they're organized; this page is the overview, and the way in on a phone.

export default function NotesHome({ items }: { items: NoteItem[] }) {
  const router = useRouter();
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  // What the sidebar's tree changes (a new folder, a note moved) shows here too.
  useEffect(() => {
    const refresh = () => router.refresh();
    window.addEventListener(STUDIO_CHANGED, refresh);
    return () => window.removeEventListener(STUDIO_CHANGED, refresh);
  }, [router]);
  const notes = items.filter((item) => item.kind === "note");
  const folders = items
    .filter((item) => item.kind === "folder")
    .map((folder) => ({ folder, name: [...folderPath(items, folder.parent).map((f) => f.title), folder.title].join(" / ") }))
    .sort((a, b) => a.name.localeCompare(b.name, "pt-BR", { sensitivity: "base" }));
  const groups = [
    { id: 0, name: "Sem pasta", notes: notes.filter((note) => !note.parent) },
    ...folders.map(({ folder, name }) => ({ id: folder.id, name, notes: notes.filter((note) => note.parent === folder.id) })),
  ].filter((group) => group.id !== 0 || group.notes.length);

  async function newNote(parent: number | null = null) {
    setBusy(true);
    try {
      const note = await createNote({ kind: "note", parent });
      emitChange();
      router.push(noteHref(note.id));
    } catch {
      toast({ text: "Não foi possível criar a nota.", tone: "error" });
      setBusy(false);
    }
  }

  async function newFolder() {
    const title = window.prompt("Nome da pasta");
    if (!title?.trim()) return;
    setBusy(true);
    try {
      await createNote({ kind: "folder", title });
      emitChange();
      router.refresh();
    } catch {
      toast({ text: "Não foi possível criar a pasta.", tone: "error" });
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="mx-auto w-full max-w-[960px] px-5 pb-28 sm:px-8">
      <header className="pb-8 pt-6 lg:pt-2">
        <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-4">
          <div className="flex min-w-0 items-center gap-4">
            <span className="hidden size-[52px] flex-none items-center justify-center rounded-[15px] bg-[var(--hover)] sm:flex">
              <Icon name="description" className="size-[30px]" />
            </span>
            <div className="min-w-0">
              <h1 className="serif text-[40px] leading-none sm:text-[52px]">Notas</h1>
              <p className="mt-2 text-[14.5px] text-[var(--ink-soft)]">
                {notes.length ? `${notes.length} ${notes.length === 1 ? "nota" : "notas"}` : "Nenhuma nota ainda"}
                {folders.length ? ` em ${folders.length} ${folders.length === 1 ? "pasta" : "pastas"}` : ""}. Organize na barra lateral: arraste para as pastas.
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" disabled={busy} onClick={newFolder} className={SECONDARY}>
              <Icon name="create_new_folder" className="size-[18px]" />
              Nova pasta
            </button>
            <button type="button" disabled={busy} onClick={() => newNote()} className={PRIMARY}>
              <Icon name="add" className="size-[18px]" />
              Nova nota
            </button>
          </div>
        </div>
      </header>

      {groups.length ? (
        <div className="flex flex-col gap-9">
          {groups.map((group) => (
            <section key={group.id} aria-label={group.name}>
              <header className="flex min-h-9 items-center justify-between gap-3 pb-2">
                <h2 className="flex min-w-0 items-center gap-2 text-[14px] font-semibold">
                  {group.id ? <Icon name="folder" className="size-[18px] flex-none text-[var(--ink-faint)]" /> : null}
                  <span className="truncate">{group.name}</span>
                  <span className="text-[12.5px] font-normal tabular-nums text-[var(--ink-faint)]">{group.notes.length}</span>
                </h2>
                {group.id ? (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => newNote(group.id)}
                    className="inline-flex items-center gap-1 text-[12.5px] text-[var(--ink-soft)] hover:text-[var(--foreground)]"
                  >
                    <Icon name="add" className="size-4" /> Nota aqui
                  </button>
                ) : null}
              </header>
              {group.notes.length ? (
                <ul className="grouped flex flex-col gap-px">
                  {group.notes.map((note) => (
                    <li key={note.id}>
                      <Link href={noteHref(note.id)} className="flex items-center gap-3 bg-[var(--panel)] px-4 py-3 transition-colors hover:bg-[var(--hover)]">
                        <Icon name="description" className="size-5 flex-none text-[var(--ink-faint)]" />
                        <span className={`min-w-0 flex-1 truncate text-[15px] ${note.title ? "" : "text-[var(--ink-faint)]"}`}>{note.title || "Sem título"}</span>
                        <Icon name="chevron_right" className="size-5 flex-none text-[var(--ink-faint)]" />
                      </Link>
                    </li>
                  ))}
                </ul>
              ) : (
                <Empty>Pasta vazia.</Empty>
              )}
            </section>
          ))}
        </div>
      ) : (
        <Empty>Nada escrito ainda. Uma nota pode ser uma ideia, uma lista, um rascunho; digite / dentro dela para títulos, listas e caixas de marcar.</Empty>
      )}
    </main>
  );
}
