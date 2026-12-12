import type { Metadata } from "next";
import { requireUser } from "@/painel/auth";
import type { Guia } from "@/painel/guia/conteudo";
import ContaTela from "@/painel/telas/ContaTela";

export const metadata: Metadata = { title: "Sua conta" };

export default async function ContaPage() {
  const { user } = await requireUser();
  const u = user as { nome?: string | null; email: string; papel?: string | null; guia?: Guia | null };
  return <ContaTela nome={u.nome ?? ""} email={u.email} estudio={u.papel === "estudio"} guia={u.guia ?? {}} />;
}
