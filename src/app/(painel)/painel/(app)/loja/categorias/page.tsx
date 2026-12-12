import type { Metadata } from "next";
import { CategoriasTela } from "@/painel/telas/LojaListas";
import { getCategorias } from "@/painel/dados";

export const metadata: Metadata = { title: "Categorias" };

export default async function CategoriasPage() {
  return <CategoriasTela categorias={await getCategorias()} />;
}
