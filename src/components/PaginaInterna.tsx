import type { ReactNode } from "react";
import Cursor from "./Cursor";
import Navbar from "./Navbar";
import Rodape from "./Rodape";
import ScrollSuave from "./ScrollSuave";
import type { LojaVitrine } from "@/lib/loja";

/**
 * A moldura das páginas além da home (catálogo, peça): a mesma navbar (com os links apontando para as seções
 * da home), o cursor, a rolagem suave e o rodapé. Sem o preloader e as entradas animadas da home.
 */
export default function PaginaInterna({ loja, children }: { loja: LojaVitrine; children: ReactNode }) {
  return (
    <>
      <ScrollSuave />
      <Cursor />
      <Navbar loja={loja} naHome={false} />
      <main className="w-full bg-white">{children}</main>
      <Rodape loja={loja} />
    </>
  );
}
