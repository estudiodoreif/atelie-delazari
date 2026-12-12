import type { Metadata } from "next";
import { notFound } from "next/navigation";
import PedidoForm from "@/painel/telas/PedidoForm";
import { getOpcoesPedido, getPedido } from "@/painel/dados";

type Props = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const pedido = await getPedido(Number((await params).id));
  return { title: pedido ? `#${pedido.numero} ${pedido.titulo}` : "Pedido" };
}

export default async function PedidoPage({ params }: Props) {
  const id = Number((await params).id);
  if (!Number.isInteger(id)) notFound();
  const [pedido, opcoes] = await Promise.all([getPedido(id), getOpcoesPedido()]);
  if (!pedido) notFound();
  return <PedidoForm key={`${pedido.id}`} inicial={pedido} opcoes={opcoes} />;
}
