import Navbar from "@/components/Navbar";
import Hero from "@/components/Hero";
import FaixaParallax from "@/components/FaixaParallax";
import Categorias from "@/components/Categorias";
import ProdutosEmDestaque from "@/components/ProdutosEmDestaque";
import Catalogo from "@/components/Catalogo";
import CtaEncomenda from "@/components/CtaEncomenda";
import MonteSeuKit from "@/components/MonteSeuKit";
import GaleriaFeedbacks from "@/components/GaleriaFeedbacks";
import Manifesto from "@/components/Manifesto";
import Preloader from "@/components/Preloader";
import Motion from "@/components/Motion";
import Cursor from "@/components/Cursor";
import ScrollSuave from "@/components/ScrollSuave";
import Rodape from "@/components/Rodape";

export default function Home() {
  return (
    <>
      <Preloader />
      <Motion />
      <ScrollSuave />
      <Cursor />
      <Navbar />

      {/* A hero é `sticky` e a faixa passa por cima dela. O wrapper existe para
          limitar esse alcance: sem ele a hero continuaria grudada no topo
          (invisível, mas presente) até o fim da página. */}
      <div className="relative">
        <Hero />
        <FaixaParallax />
      </div>

      <Categorias />
      <ProdutosEmDestaque />
      <Catalogo />
      <CtaEncomenda />
      <MonteSeuKit />
      <GaleriaFeedbacks />
      <Manifesto />
      <Rodape />
    </>
  );
}
