import type { Metadata } from "next";
import ProdutosTela from "@/painel/telas/ProdutosTela";
import { getProdutos } from "@/painel/dados";

export const metadata: Metadata = { title: "Produtos" };

export default async function ProdutosPage() {
  return <ProdutosTela produtos={await getProdutos()} />;
}
