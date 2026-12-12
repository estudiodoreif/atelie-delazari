"use client";

import type { Editor } from "@tiptap/core";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { emitChange } from "@/painel/ui/events";
import Icon from "@/painel/ui/Icon";
import NoteEditor from "@/painel/notas/NoteEditor";
import { folderPath } from "@/painel/notas/NotesTree";
import { ICON_BUTTON } from "@/painel/ui/PageHeader";
import { useToast } from "@/painel/ui/Toasts";
import { relativeTime } from "@/painel/formato";
import { deleteNote, updateNote } from "@/painel/notas/acoes";
import type { Doc, NoteFull, NoteItem } from "@/painel/types";

// Notas (09/12/2026): one note, on a page of its own. The folders it sits in above, a big title, and the
// same Notion-like text as a task's ("/" for blocks, Markdown shortcuts). Everything saves itself.

const TITLE_SAVE_MS = 500;

export default function NoteScreen({ note, items }: { note: NoteFull; items: NoteItem[] }) {
  const router = useRouter();
  const toast = useToast();
  const editor = useRef<Editor | null>(null);
  const [title, setTitle] = useState(note.title);
  const [parent, setParent] = useState(note.parent);
  const [saved, setSaved] = useState<{ state: "idle" | "saving" | "error"; at: string }>({ state: "idle", at: note.updatedAt });
  const titleTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pendingTitle = useRef<string | null>(null);

  const folders = items.filter((item) => item.kind === "folder");
  const path = folderPath(items, parent);

  function save(patch: { title?: string; body?: Doc | null; parent?: number | null }) {
    setSaved((s) => ({ ...s, state: "saving" }));
    return updateNote(note.id, patch).then(
      (updated) => {
        setSaved({ state: "idle", at: updated.updatedAt });
        if ("title" in patch || "parent" in patch) emitChange();
      },
      () => {
        setSaved((s) => ({ ...s, state: "error" }));
        toast({ text: "Não foi possível salvar a nota.", tone: "error" });
      },
    );
  }
  const saveRef = useRef(save);
  useEffect(() => {
    saveRef.current = save;
  });

  function changeTitle(value: string) {
    setTitle(value);
    pendingTitle.current = value;
    if (titleTimer.current) clearTimeout(titleTimer.current);
    titleTimer.current = setTimeout(() => {
      titleTimer.current = null;
      pendingTitle.current = null;
      save({ title: value });
    }, TITLE_SAVE_MS);
  }

  // Leaving the page doesn't lose the last letters of the title.
  useEffect(
    () => () => {
      if (titleTimer.current) clearTimeout(titleTimer.current);
      if (pendingTitle.current !== null) saveRef.current({ title: pendingTitle.current });
    },
    [],
  );

  // "Editada há 3 min" moves on by itself.
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const tick = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(tick);
  }, []);

  function remove() {
    if (!window.confirm(`Apagar a nota “${title.trim() || "Sem título"}”? Não dá para desfazer.`)) return;
    if (titleTimer.current) clearTimeout(titleTimer.current);
    pendingTitle.current = null;
    deleteNote(note.id).then(
      () => {
        emitChange();
        router.push("/painel/notas");
      },
      () => toast({ text: "Não foi possível apagar a nota.", tone: "error" }),
    );
  }

  return (
    <main className="mx-auto w-full max-w-[820px] px-5 pb-28 pt-6 sm:px-8 lg:pt-10">
      <div className="flex min-h-9 flex-wrap items-center justify-between gap-3">
        <nav aria-label="Pastas" className="flex min-w-0 flex-wrap items-center gap-1.5 text-[13px] text-[var(--ink-faint)]">
          <Link href="/painel/notas" className="hover:text-[var(--foreground)]">
            Notas
          </Link>
          {path.map((folder) => (
            <span key={folder.id} className="flex items-center gap-1.5">
              <span aria-hidden="true" className="text-[var(--line)]">
                /
              </span>
              <span className="flex items-center gap-1 text-[var(--ink-soft)]">
                <Icon name="folder" className="size-4" />
                {folder.title}
              </span>
            </span>
          ))}
        </nav>
        <div className="flex items-center gap-1.5">
          <label className="relative flex h-9 items-center gap-1.5 rounded-[10px] border border-[var(--line)] bg-[var(--raised)] pl-2.5 pr-2 text-[13px] text-[var(--ink-soft)] hover:bg-[var(--hover)]">
            <Icon name="drive_file_move" className="size-[18px]" />
            <span className="max-w-[160px] truncate">{parent ? (folders.find((f) => f.id === parent)?.title ?? "Pasta") : "Sem pasta"}</span>
            <Icon name="keyboard_arrow_down" className="size-4" />
            <select
              aria-label="Mover para a pasta"
              value={parent ?? ""}
              onChange={(e) => {
                const next = e.target.value ? Number(e.target.value) : null;
                setParent(next);
                save({ parent: next });
              }}
              className="absolute inset-0 cursor-pointer opacity-0"
            >
              <option value="">Sem pasta</option>
              {folders.map((folder) => (
                <option key={folder.id} value={folder.id}>
                  {[...folderPath(items, folder.parent).map((f) => f.title), folder.title].join(" / ")}
                </option>
              ))}
            </select>
          </label>
          <button type="button" onClick={remove} aria-label="Apagar a nota" title="Apagar a nota" className={ICON_BUTTON}>
            <Icon name="delete" className="size-5" />
          </button>
        </div>
      </div>

      <textarea
        value={title}
        onChange={(e) => changeTitle(e.target.value.replace(/\n/g, " "))}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            editor.current?.commands.focus("start");
          }
        }}
        autoFocus={!note.title}
        rows={1}
        placeholder="Sem título"
        aria-label="Título da nota"
        className="serif mt-8 block w-full resize-none overflow-hidden bg-transparent text-[40px] leading-[1.02] outline-none [field-sizing:content] placeholder:text-[var(--ink-faint)] sm:text-[52px]"
      />
      <p className="mt-3 text-[12.5px] text-[var(--ink-faint)]" aria-live="polite" suppressHydrationWarning>
        {saved.state === "saving" ? "Salvando…" : saved.state === "error" ? "Não salvou. Tente de novo." : `Editada ${relativeTime(saved.at, now)}`}
      </p>

      <div className="note-page mt-8">
        <NoteEditor value={note.body} onChange={(body) => save({ body })} editorRef={editor} />
      </div>
    </main>
  );
}
