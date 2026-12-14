import Link from "next/link";
import Container from "./ui/Container";
import { caixa, interna } from "@/lib/geometria";
import type { CategoriaVitrine } from "@/lib/loja";

export default function Categorias({ categorias }: { categorias: CategoriaVitrine[] }) {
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
          {categorias.map(({ id, slug, nome, foto, enquadramento }) => (
            <Link
              key={id}
              href={`/catalogo?categoria=${slug}`}
              /* sem padding: `cqw` resolve sobre o content box, então ele
                 precisa coincidir com a largura do card */
              className="group @container relative block h-[280px] w-[calc(50%-0.5rem)] shrink-0 snap-start overflow-clip rounded-xl bg-[rgba(234,234,234,0.4)] transition-colors duration-500 hover:bg-[rgba(234,234,234,0.85)] sm:h-[340px] sm:w-[calc(33.333%-0.667rem)] lg:h-[420px] lg:w-auto lg:min-w-px"
            >
              {/* `scale` e `translate` são propriedades separadas no Tailwind
                  v4, então o zoom do hover convive com a centralização. */}
              <div
                className="absolute -translate-x-1/2 -translate-y-1/2 transition-[scale] duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-[1.06]"
                style={caixa(enquadramento)}
              >
                {enquadramento?.giro ? (
                  <div className="flex h-full w-full items-center justify-center">
                    <div className="relative shrink-0" style={interna(enquadramento.giro)}>
                      <img
                        src={foto}
                        alt=""
                        loading="lazy"
                        decoding="async"
                        className="pointer-events-none absolute inset-0 size-full max-w-none object-cover"
                      />
                    </div>
                  </div>
                ) : (
                  <img
                    src={foto}
                    alt=""
                    loading="lazy"
                    decoding="async"
                    className="pointer-events-none absolute inset-0 size-full max-w-none object-cover"
                  />
                )}
              </div>

              <p className="relative px-4 py-3 font-condensed-light text-xl leading-tight tracking-[2px] text-black md:px-5 md:text-2xl lg:px-6 lg:py-4 lg:text-[32px] lg:leading-[54.092px]">
                {nome}
              </p>
            </Link>
          ))}
        </div>
      </Container>
    </section>
  );
}
