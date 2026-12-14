"use client";

import Container from "./ui/Container";
import SetaCarrossel from "./ui/SetaCarrossel";
import { useCarrossel } from "./ui/useCarrossel";
import Link from "next/link";
import CardProduto from "./CardProduto";
import type { LojaVitrine, ProdutoVitrine } from "@/lib/loja";

export default function Catalogo({ produtos, loja }: { produtos: ProdutoVitrine[]; loja: LojaVitrine }) {
  const {
    trilhoRef,
    aoRolar,
    andar,
    irParaPagina,
    paginas,
    pagina,
    noInicio,
    noFim,
  } = useCarrossel();

  return (
    <section id="catalogo" className="w-full bg-white">
      <Container className="flex flex-col items-center gap-10 py-20 md:gap-14 md:py-28 lg:gap-16 lg:py-32">
        <div className="flex w-full items-center gap-4 md:gap-8" data-anim="grupo">
          <img
            src="/images/catalogo-line.svg"
            alt=""
            className="h-0.5 w-8 shrink-0 md:w-[59px]"
          />
          <h2 className="font-condensed-light text-[clamp(2rem,4.4vw,4rem)] uppercase tracking-[-2px] text-black">
            PEÇAS DISPONÍVEIS
          </h2>
        </div>

        <div className="flex w-full flex-col items-center gap-8 md:gap-12">
          <div className="flex w-full items-center gap-4 md:gap-8">
            <div className="hidden md:block">
              <SetaCarrossel
                direcao="anterior"
                onClick={() => andar(-1)}
                desabilitada={noInicio}
              />
            </div>

            <div
              ref={trilhoRef}
              onScroll={aoRolar}
              data-anim="grupo"
              /* `overflow-y-hidden` é obrigatório: com só `overflow-x-auto`, o
                 eixo vertical vira `auto` sozinho, e qualquer transbordo
                 momentâneo (a entrada em GSAP desloca os cards) abria um
                 scroll vertical dentro do trilho. O `py-2 -my-2` devolve o
                 espaço que o hover precisa para levantar o card sem cortar. */
              className="flex min-w-px flex-1 snap-x snap-mandatory gap-4 overflow-x-auto overflow-y-hidden scroll-smooth py-2 -my-2 md:gap-8 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
            >
              {produtos.map((produto, i) => (
                <CardProduto
                  key={produto.id}
                  produto={produto}
                  loja={loja}
                  numero={i + 1}
                  className="w-[calc(100%-1rem)] shrink-0 snap-start sm:w-[calc(50%-0.5rem)] lg:w-[calc((100%-4rem)/3)]"
                />
              ))}
            </div>

            <div className="hidden md:block">
              <SetaCarrossel
                direcao="proximo"
                onClick={() => andar(1)}
                desabilitada={noFim}
              />
            </div>
          </div>

          <div className="flex items-center gap-2">
            {Array.from({ length: paginas }, (_, i) => (
              <button
                key={i}
                type="button"
                onClick={() => irParaPagina(i)}
                aria-label={`Ir para a página ${i + 1}`}
                aria-current={i === pagina}
                className="p-0.5"
              >
                <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden>
                  {i === pagina && (
                    <circle cx="8" cy="8" r="7.75" stroke="black" strokeWidth="0.5" />
                  )}
                  <circle
                    cx="8"
                    cy="8"
                    r="3.33333"
                    fill="black"
                    fillOpacity={i === pagina ? 1 : 0.2}
                  />
                </svg>
              </button>
            ))}
          </div>

          <Link
            href="/catalogo"
            className="btn flex items-center justify-center rounded-full border border-black px-8 py-3 font-condensed text-lg tracking-[1px] text-black transition-colors hover:bg-black hover:text-white"
          >
            VER CATÁLOGO COMPLETO
          </Link>
        </div>
      </Container>
    </section>
  );
}
