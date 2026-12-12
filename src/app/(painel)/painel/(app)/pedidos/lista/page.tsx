import type { Metadata } from "next";
import PedidosTela from "@/painel/telas/PedidosTela";
import { getPedidos } from "@/painel/dados";

export const metadata: Metadata = { title: "Pedidos" };

export default async function PedidosListaPage() {
  return <PedidosTela pedidos={await getPedidos()} vista="lista" />;
}
