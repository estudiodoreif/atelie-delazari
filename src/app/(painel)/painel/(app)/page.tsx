import type { Metadata } from "next";
import HojeTela from "@/painel/telas/HojeTela";
import { requireUser } from "@/painel/auth";
import { getLancamentos, getPedidos, getProdutos } from "@/painel/dados";

export const metadata: Metadata = { title: "Hoje" };

export default async function HojePage() {
  const { user } = await requireUser();
  const [pedidos, lancamentos, produtos] = await Promise.all([getPedidos(), getLancamentos(), getProdutos()]);
  const nome = (user as { nome?: string | null }).nome || user.email.split("@")[0];
  return <HojeTela nome={nome} pedidos={pedidos} lancamentos={lancamentos} produtos={produtos} />;
}
