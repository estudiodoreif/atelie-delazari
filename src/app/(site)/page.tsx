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
import { getVitrine } from "@/lib/cms";
import { srcDa } from "@/lib/imagens";
import { getImagensDoSite } from "@/lib/imagens-cms";

// Os dados vêm do CMS (src/lib/cms.ts) e descem por prop: o JSX e os `data-anim` das seções não mudam.
// A página é estática; salvar no painel ou no /admin a refaz (src/collections/hooks.ts).
export default async function Home() {
  const [{ loja, catalogo, destaques, kit, categorias, depoimentos }, imagens] = await Promise.all([getVitrine(), getImagensDoSite()]);
  // As fotos de Loja › Imagens do site (as originais, se ninguém trocou).
  const orbita = imagens.orbita.map(srcDa);
  const topo = imagens.topo.map((i) => ({ src: srcDa(i), alt: i.alt }));
  const faixa = { src: srcDa(imagens.faixa[0]), alt: imagens.faixa[0].alt };
  const galeria = imagens.galeria.map(srcDa);
  return (
    <>
      <Preloader orbita={orbita} />
      <Motion />
      <ScrollSuave />
      <Cursor />
      <Navbar loja={loja} />

      {/* A hero é `sticky` e a faixa passa por cima dela. O wrapper existe para
          limitar esse alcance: sem ele a hero continuaria grudada no topo
          (invisível, mas presente) até o fim da página. */}
      <div className="relative">
        <Hero loja={loja} pecas={topo} />
        <FaixaParallax foto={faixa} />
      </div>

      <Categorias categorias={categorias} />
      {destaques.length > 0 && <ProdutosEmDestaque destaques={destaques} loja={loja} />}
      <Catalogo produtos={catalogo} loja={loja} />
      <CtaEncomenda loja={loja} />
      <MonteSeuKit produtos={kit} loja={loja} />
      <GaleriaFeedbacks depoimentos={depoimentos} fotos={galeria} />
      <Manifesto orbita={orbita} />
      <Rodape loja={loja} />
    </>
  );
}
