import type { Metadata } from "next";
import PedidoForm from "@/painel/telas/PedidoForm";
import { pedidoVazio } from "@/painel/pedido";
import { getCliente, getOpcoesPedido } from "@/painel/dados";

export const metadata: Metadata = { title: "Novo pedido" };

type Props = { searchParams: Promise<{ cliente?: string }> };

export default async function NovoPedidoPage({ searchParams }: Props) {
  const { cliente } = await searchParams;
  const [opcoes, deQuem] = await Promise.all([getOpcoesPedido(), cliente ? getCliente(Number(cliente)) : null]);
  const inicial = { ...pedidoVazio(), cliente: deQuem ? { id: deQuem.cliente.id, nome: deQuem.cliente.nome } : null };
  return <PedidoForm inicial={inicial} opcoes={opcoes} />;
}
