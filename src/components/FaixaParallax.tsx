/**
 * Faixa de foto que ocupa a tela inteira e sobe por cima da hero no primeiro
 * scroll — a hero fica parada (sticky) e esta seção passa na frente.
 *
 * A foto é mais alta que a caixa (130%) justamente para ter margem de
 * deslocamento: o Motion.tsx a desloca em yPercent enquanto a seção cruza a
 * tela, e é essa diferença de velocidade que dá o parallax.
 */
export default function FaixaParallax({ foto }: { foto?: { src: string; alt: string } }) {
  return (
    <section
      data-parallax-caixa
      aria-label="Peças Delazari em uso"
      className="relative z-10 h-[100svh] w-full overflow-hidden bg-black"
    >
      <img
        src={foto?.src || "/images/parallax-mesa.webp"}
        alt={foto?.alt || "Mesa de piquenique com tábua, bowls e pratos de madeira Delazari"}
        data-parallax="-23"
        /* Os 10% de cima já aparecem no primeiro quadro: se for lazy, a faixa
           entra preta e a foto chega depois. */
        loading="eager"
        decoding="async"
        draggable={false}
        className="absolute inset-x-0 top-0 h-[130%] w-full select-none object-cover"
      />
    </section>
  );
}
