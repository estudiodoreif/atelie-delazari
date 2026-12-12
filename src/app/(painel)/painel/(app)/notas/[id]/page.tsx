import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { cache } from "react";
import NoteScreen from "@/painel/notas/NoteScreen";
import { requireUser } from "@/painel/auth";
import { getNote, getNotes } from "@/painel/notas/dados";

type NotePageProps = { params: Promise<{ id: string }> };

// Read once for the title and the page.
const byId = cache(async (id: number) => getNote(await requireUser(), id));

const load = async (params: NotePageProps["params"]) => {
  const id = Number((await params).id);
  return Number.isInteger(id) && id > 0 ? byId(id) : null;
};

export async function generateMetadata({ params }: NotePageProps): Promise<Metadata> {
  const note = await load(params);
  return { title: note ? note.title || "Sem título" : "Nota" };
}

export default async function NotePage({ params }: NotePageProps) {
  const [note, items] = await Promise.all([load(params), requireUser().then(getNotes)]);
  if (!note || note.kind !== "note") notFound();
  return <NoteScreen key={note.id} note={note} items={items} />;
}
