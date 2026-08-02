import type { CSSProperties } from "react";
import Container from "./ui/Container";

/**
 * Geometria das fotos vinda do Figma (card base de 316x532), em `cqw`
 * (1cqw = 1% da largura do card) para escalar junto com ele.
 *
 * O card agora é mais baixo que no protótipo, então tudo é reduzido por
 * `AJUSTE` — sem isso a foto ficaria grande demais para a nova janela e
 * o produto apareceria cortado.
 */
const AJUSTE = 0.72;

type Foto = {
  /** largura, altura, deslocamento x e y — em cqw, escala do Figma */
  w: number;
  h: number;
  x: number;
  y: number;
};

type Categoria = {
  label: string;
  src: string;
  foto: Foto;
  /** caixa interna rotacionada, quando a foto tem rotação no Figma */
  giro?: { w: number; h: number; transform: string };
};

function caixa({ w, h, x, y }: Foto): CSSProperties {
  return {
    width: `${w * AJUSTE}cqw`,
    height: `${h * AJUSTE}cqw`,
    left: `calc(50% + ${x * AJUSTE}cqw)`,
    top: `calc(50% + ${y * AJUSTE}cqw)`,
  };
}

function interna(g: NonNullable<Categoria["giro"]>): CSSProperties {
  return {
    width: `${g.w * AJUSTE}cqw`,
    height: `${g.h * AJUSTE}cqw`,
    transform: g.transform,
  };
}

const CATEGORIAS: Categoria[] = [
  {
    label: "PORTA-COPO",
    src: "/images/cat-porta-copo.webp",
    foto: { w: 193.038, h: 258.544, x: 31.133, y: 54.392 },
  },
  {
    label: "FRUTEIRAS",
    src: "/images/cat-fruteiras.webp",
    foto: { w: 252.604, h: 333.264, x: 30.415, y: 40.247 },
    giro: { w: 244.174, h: 327.019, transform: "rotate(-1.49deg)" },
  },
  {
    label: "TÁBUAS",
    src: "/images/cat-tabuas.webp",
    foto: { w: 240.805, h: 302.008, x: 7.984, y: 27.111 },
    giro: {
      w: 207.826,
      h: 278.339,
      transform: "scaleY(-1) rotate(-172.86deg)",
    },
  },
  {
    label: "UTENSÍLIOS",
    src: "/images/cat-utensilios.webp",
    foto: { w: 243.671, h: 326.266, x: 16.772, y: 20.589 },
  },
];

export default function Categorias() {
  return (
    <section id="categorias" className="w-full bg-white">
      <Container className="flex flex-col items-center gap-10 py-20 md:gap-14 md:py-28 lg:gap-16 lg:py-32">
        <h2
          data-anim="titulo"
          className="text-center font-condensed-light text-[clamp(2rem,4.4vw,4rem)] uppercase tracking-[-2px] text-black"
        >
          NAVEGUE por categorias
        </h2>

        {/* Carrossel com swipe abaixo de lg; grid de 4 colunas no desktop. */}
        {/* `scroll-pl-*` acompanha o padding: sem isso o snap engole a margem
            lateral e o primeiro card cola na borda da tela. */}
        <div
          data-anim="grupo"
          className="-mx-6 flex w-[calc(100%+3rem)] snap-x snap-mandatory scroll-pl-6 gap-4 overflow-x-auto px-6 md:-mx-10 md:w-[calc(100%+5rem)] md:scroll-pl-10 md:px-10 lg:mx-0 lg:grid lg:w-full lg:grid-cols-4 lg:overflow-visible lg:px-0 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          {CATEGORIAS.map(({ label, src, foto, giro }) => (
            <div
              key={label}
              /* sem padding: `cqw` resolve sobre o content box, então ele
                 precisa coincidir com a largura do card */
              className="group @container relative h-[280px] w-[calc(50%-0.5rem)] shrink-0 snap-start overflow-clip rounded-xl bg-[rgba(234,234,234,0.4)] transition-colors duration-500 hover:bg-[rgba(234,234,234,0.85)] sm:h-[340px] sm:w-[calc(33.333%-0.667rem)] lg:h-[420px] lg:w-auto lg:min-w-px"
            >
              {/* `scale` e `translate` são propriedades separadas no Tailwind
                  v4, então o zoom do hover convive com a centralização. */}
              <div
                className="absolute -translate-x-1/2 -translate-y-1/2 transition-[scale] duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-[1.06]"
                style={caixa(foto)}
              >
                {giro ? (
                  <div className="flex h-full w-full items-center justify-center">
                    <div className="relative shrink-0" style={interna(giro)}>
                      <img
                        src={src}
                        alt=""
                        loading="lazy"
                        decoding="async"
                        className="pointer-events-none absolute inset-0 size-full max-w-none object-cover"
                      />
                    </div>
                  </div>
                ) : (
                  <img
                    src={src}
                    alt=""
                    loading="lazy"
                    decoding="async"
                    className="pointer-events-none absolute inset-0 size-full max-w-none object-cover"
                  />
                )}
              </div>

              <p className="relative px-4 py-3 font-condensed-light text-xl leading-tight tracking-[2px] text-black md:px-5 md:text-2xl lg:px-6 lg:py-4 lg:text-[32px] lg:leading-[54.092px]">
                {label}
              </p>
            </div>
          ))}
        </div>
      </Container>
    </section>
  );
}
