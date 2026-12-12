import type { Metadata } from "next";
import NotesHome from "@/painel/notas/NotesHome";
import { requireUser } from "@/painel/auth";
import { getNotes } from "@/painel/notas/dados";

export const metadata: Metadata = { title: "Notas" };

export default async function NotesPage() {
  const items = await getNotes(await requireUser());
  return <NotesHome items={items} />;
}
