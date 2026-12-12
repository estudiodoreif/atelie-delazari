import type { Metadata } from "next";
import { requireUser } from "@/painel/auth";
import { getLoja } from "@/painel/dados";
import { getPaginaDeLinks } from "@/lib/links-cms";
import LinksTela from "@/painel/telas/LinksTela";

export const metadata: Metadata = { title: "Página de links" };

export default async function LinksPage() {
  await requireUser();
  const [pagina, loja] = await Promise.all([getPaginaDeLinks(), getLoja()]);
  return <LinksTela inicial={pagina} whatsapp={loja.whatsapp ?? ""} instagram={loja.instagram ?? ""} />;
}
