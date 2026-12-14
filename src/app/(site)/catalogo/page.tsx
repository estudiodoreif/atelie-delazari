import type { Metadata } from "next";
import { Suspense } from "react";
import CatalogoCompleto from "@/components/CatalogoCompleto";
import PaginaInterna from "@/components/PaginaInterna";
import Container from "@/components/ui/Container";
import { getVitrine } from "@/lib/cms";

export const metadata: Metadata = {
  title: "Catálogo · Atêlie Delazari",
  description: "Todas as peças do ateliê, feitas à mão em madeira nobre: filtre por categoria, madeira e disponibilidade.",
};

/**
 * O catálogo inteiro (14/12/2026). Estático como a home (salvar no painel refaz); os filtros rodam no navegador
 * e ficam no endereço (?categoria=tabuas&madeira=3), para dar para mandar o link de uma busca.
 */
export default async function CatalogoPage() {
  const { loja, catalogo, categorias, madeiras } = await getVitrine();
  return (
    <PaginaInterna loja={loja}>
      <Container className="flex flex-col gap-8 pt-12 pb-20 md:gap-12 md:pt-16 md:pb-28">
        <div className="flex w-full items-center gap-4 md:gap-8">
          <img src="/images/catalogo-line.svg" alt="" className="h-0.5 w-8 shrink-0 md:w-[59px]" />
          <h1 className="font-condensed-light text-[clamp(2.5rem,5.5vw,5rem)] uppercase leading-none tracking-[-2px] text-black">
            CATÁLOGO
          </h1>
        </div>
        <Suspense fallback={<div className="min-h-[60vh]" />}>
          <CatalogoCompleto produtos={catalogo} categorias={categorias} madeiras={madeiras} loja={loja} />
        </Suspense>
      </Container>
    </PaginaInterna>
  );
}
