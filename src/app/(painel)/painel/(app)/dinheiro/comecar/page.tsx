import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Onboarding } from "@/painel/ui/dinheiro/onboarding/onboarding";
import { obterConta } from "@/painel/dinheiro/dados/leitura";
import { exigirUsuario } from "@/painel/dinheiro/dados/sessao";
import { dataDeHoje } from "@/painel/dinheiro/lib/formato";
import { INICIO_APP } from "@/painel/dinheiro/lib/rotas";

export const metadata: Metadata = { title: "Começar" };

/**
 * Onboarding obrigatório do Planej: quem ainda não tem conta corrente passa por aqui (o layout do app redireciona).
 * Quem já tem conta volta para o Início: as contas em uso não importam extrato de novo.
 */
export default async function PaginaComecar() {
  const usuario = await exigirUsuario();
  if (await obterConta(usuario.id)) redirect(INICIO_APP);
  return <Onboarding nome={usuario.nome} hoje={dataDeHoje()} />;
}
