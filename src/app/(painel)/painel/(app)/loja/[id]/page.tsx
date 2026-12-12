import type { Metadata } from "next";
import { notFound } from "next/navigation";
import ProdutoForm from "@/painel/telas/ProdutoForm";
import { getOpcoesLoja, getProduto, produtoParaForm } from "@/painel/dados";

type Props = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const produto = await getProduto(Number((await params).id));
  return { title: produto?.nome ?? "Produto" };
}

export default async function ProdutoPage({ params }: Props) {
  const id = Number((await params).id);
  if (!Number.isInteger(id)) notFound();
  const [produto, opcoes] = await Promise.all([getProduto(id), getOpcoesLoja()]);
  if (!produto) notFound();
  return <ProdutoForm key={produto.id} inicial={produtoParaForm(produto)} opcoes={opcoes} />;
}
