"use server";

import { requireUser } from "@/painel/auth";
import { toNoteItem } from "./dados";
import type { Doc, NoteItem } from "@/painel/types";

// Notas (09/12/2026): the notepad's writes. Each checks the session again and writes as the signed-in user;
// only the title, the text and the folder can be changed. A folder can't be moved into itself or into one
// of its own folders, and deleting a folder keeps what was in it, one level up.

const access = (user: Awaited<ReturnType<typeof requireUser>>["user"]) => ({ overrideAccess: false, user }) as const;

const title = (value: unknown) => (typeof value === "string" ? value.trim().slice(0, 200) : "");

const doc = (value: unknown): Doc | null =>
  value && typeof value === "object" && (value as Doc).type === "doc" ? (value as Doc) : null;

const noteId = (value: unknown) => (typeof value === "number" && Number.isInteger(value) && value > 0 ? value : null);

/** The folders as a map of id → its own folder, to walk up from any of them. */
async function folderParents(session: Awaited<ReturnType<typeof requireUser>>) {
  const { payload, user } = session;
  const folders = await payload.find({
    collection: "notas",
    where: { kind: { equals: "folder" } },
    pagination: false,
    depth: 0,
    select: { parent: true },
    ...access(user),
  });
  return new Map(folders.docs.map((folder) => [folder.id, typeof folder.parent === "number" ? folder.parent : (folder.parent?.id ?? null)]));
}

/** A folder `item` may go into: an existing folder that isn't the item itself nor inside it. */
async function validParent(session: Awaited<ReturnType<typeof requireUser>>, parent: unknown, item?: number) {
  const id = noteId(parent);
  if (!id) return null;
  const parents = await folderParents(session);
  if (!parents.has(id)) return null;
  for (let at: number | null = id, steps = 0; at && steps < 100; at = parents.get(at) ?? null, steps++) {
    if (at === item) return null;
  }
  return id;
}

export async function createNote(input: { kind: "note" | "folder"; parent?: number | null; title?: string }): Promise<NoteItem> {
  const session = await requireUser();
  const kind = input.kind === "folder" ? "folder" : "note";
  const created = await session.payload.create({
    collection: "notas",
    data: { kind, title: title(input.title) || (kind === "folder" ? "Nova pasta" : ""), parent: await validParent(session, input.parent) },
    depth: 0,
    ...access(session.user),
  });
  return toNoteItem(created);
}

export async function updateNote(id: number, patch: { title?: string; body?: Doc | null; parent?: number | null }) {
  const session = await requireUser();
  const data: Record<string, unknown> = {};
  if ("title" in patch) data.title = title(patch.title);
  if ("body" in patch) data.body = doc(patch.body);
  if ("parent" in patch) data.parent = await validParent(session, patch.parent, id);
  const updated = await session.payload.update({ collection: "notas", id, data, depth: 0, ...access(session.user) });
  return { ...toNoteItem(updated), updatedAt: updated.updatedAt };
}

export async function deleteNote(id: number) {
  const session = await requireUser();
  const { payload, user } = session;
  const note = await payload.findByID({ collection: "notas", id, depth: 0, ...access(user) });
  if (note.kind === "folder") {
    const up = typeof note.parent === "number" ? note.parent : (note.parent?.id ?? null);
    await payload.update({ collection: "notas", where: { parent: { equals: id } }, data: { parent: up }, depth: 0, ...access(user) });
  }
  await payload.delete({ collection: "notas", id, ...access(user) });
}
