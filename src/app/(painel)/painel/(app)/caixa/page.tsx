import type { Metadata } from "next";
import { Suspense } from "react";
import CaixaTela from "@/painel/telas/CaixaTela";
import { getLancamentos } from "@/painel/dados";

export const metadata: Metadata = { title: "Caixa" };

export default async function CaixaPage() {
  const lancamentos = await getLancamentos();
  return (
    <Suspense>
      <CaixaTela lancamentos={lancamentos} />
    </Suspense>
  );
}
