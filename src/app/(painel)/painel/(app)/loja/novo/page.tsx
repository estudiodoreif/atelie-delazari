import type { Metadata } from "next";
import ProdutoForm from "@/painel/telas/ProdutoForm";
import { produtoVazio } from "@/painel/produto";
import { getOpcoesLoja } from "@/painel/dados";

export const metadata: Metadata = { title: "Novo produto" };

export default async function NovoProdutoPage() {
  return <ProdutoForm inicial={produtoVazio} opcoes={await getOpcoesLoja()} />;
}
