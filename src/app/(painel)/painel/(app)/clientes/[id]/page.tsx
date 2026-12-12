import type { Metadata } from "next";
import { notFound } from "next/navigation";
import ClienteForm from "@/painel/telas/ClienteForm";
import { getCliente } from "@/painel/dados";

type Props = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const dados = await getCliente(Number((await params).id));
  return { title: dados?.cliente.nome ?? "Cliente" };
}

export default async function ClientePage({ params }: Props) {
  const id = Number((await params).id);
  if (!Number.isInteger(id)) notFound();
  const dados = await getCliente(id);
  if (!dados) notFound();
  return <ClienteForm key={dados.cliente.id} inicial={dados.cliente} pedidos={dados.pedidos} />;
}
