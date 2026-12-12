import type { Metadata } from "next";
import ConfiguracoesTela from "@/painel/telas/ConfiguracoesTela";
import { getLoja } from "@/painel/dados";

export const metadata: Metadata = { title: "Configurações" };

export default async function ConfiguracoesPage() {
  const { id: _id, updatedAt: _u, createdAt: _c, ...loja } = await getLoja();
  return <ConfiguracoesTela loja={loja as Record<string, string | number | null>} />;
}
