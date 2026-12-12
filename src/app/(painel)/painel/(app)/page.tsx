import type { Metadata } from "next";
import HojeTela from "@/painel/telas/HojeTela";
import { requireUser } from "@/painel/auth";
import { getAReceber, getPedidos, getProdutos } from "@/painel/dados";
import { estadoDosPassos } from "@/painel/guia/acoes";

export const metadata: Metadata = { title: "Hoje" };

export default async function HojePage() {
  const { user } = await requireUser();
  const [pedidos, aReceber, produtos, passos] = await Promise.all([getPedidos(), getAReceber(), getProdutos(), estadoDosPassos()]);
  const nome = (user as { nome?: string | null }).nome || user.email.split("@")[0];
  return <HojeTela nome={nome} pedidos={pedidos} aReceber={aReceber} produtos={produtos} passos={passos} />;
}
