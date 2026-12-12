import "server-only";
import type { Payload, TypedUser } from "payload";
import type { Nota as Note } from "@/payload-types";
import type { Doc, NoteFull, NoteItem } from "@/painel/types";

// Notas (09/12/2026): reading the notepad. Folders first, then notes, each by title; a note without a
// title sorts as "Sem título".

const asAccess = (user: TypedUser) => ({ overrideAccess: false, user }) as const;

const parentId = (parent: Note["parent"]) => (typeof parent === "number" ? parent : (parent?.id ?? null));

export const toNoteItem = (note: Pick<Note, "id" | "title" | "kind" | "parent">): NoteItem => ({
  id: note.id,
  title: note.title?.trim() ?? "",
  kind: note.kind === "folder" ? "folder" : "note",
  parent: parentId(note.parent),
});

const byTitle = (a: NoteItem, b: NoteItem) =>
  a.kind !== b.kind ? (a.kind === "folder" ? -1 : 1) : (a.title || "Sem título").localeCompare(b.title || "Sem título", "pt-BR", { sensitivity: "base" });

export async function getNotes({ payload, user }: { payload: Payload; user: TypedUser }): Promise<NoteItem[]> {
  const result = await payload.find({
    collection: "notas",
    pagination: false,
    depth: 0,
    select: { title: true, kind: true, parent: true },
    ...asAccess(user),
  });
  return result.docs.map(toNoteItem).sort(byTitle);
}

export async function getNote({ payload, user }: { payload: Payload; user: TypedUser }, id: number): Promise<NoteFull | null> {
  const note = await payload.findByID({ collection: "notas", id, depth: 0, disableErrors: true, ...asAccess(user) });
  if (!note) return null;
  return { ...toNoteItem(note), body: (note.body as Doc | null) ?? null, updatedAt: note.updatedAt };
}
