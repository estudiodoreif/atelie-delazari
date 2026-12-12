import { redirect } from "next/navigation";
import type { ReactNode } from "react";
import { obterConta } from "@/painel/dinheiro/dados/leitura";
import { exigirUsuario } from "@/painel/dinheiro/dados/sessao";

/** The screens that read the account: without one yet, "Conta e dados" brings it (Planej's backup, or a statement). */
export default async function LayoutComConta({ children }: { children: ReactNode }) {
  const usuario = await exigirUsuario();
  if (!(await obterConta(usuario.id))) redirect("/painel/dinheiro/comecar");
  return children;
}
