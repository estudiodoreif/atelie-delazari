"use client";

import Container from "./ui/Container";
import SetaCarrossel from "./ui/SetaCarrossel";
import { useCarrossel } from "./ui/useCarrossel";
import { botaoDaSituacao, rotuloDaSituacao, whatsappPeca, type LojaVitrine, type ProdutoVitrine } from "@/lib/loja";
import type { Situacao } from "@/painel/opcoes";

const PONTO: Record<Situacao, number> = { pronta: 0, encomenda: 1, esgotado: 2 };

/** Indicador de estoque do card: 3 pontos, o aceso diz a situação (pronta entrega, sob encomenda, esgotado). */
function PontosEstoque({ situacao }: { situacao: Situacao }) {
  const aceso = PONTO[situacao];
  return (
    <div className="flex items-center gap-2" role="img" aria-label={rotuloDaSituacao(situacao)} title={rotuloDaSituacao(situacao)}>
      {[0, 1, 2].map((i) => (
        <svg key={i} width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden>
          {i === aceso && (
            <circle cx="8" cy="8" r="7.75" stroke="black" strokeWidth="0.5" />
          )}
          <circle cx="8" cy="8" r="3.33333" fill="black" fillOpacity={i === aceso ? 1 : 0.2} />
        </svg>
      ))}
    </div>
  );
}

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
                <article
                  key={produto.id}
                  className="group flex h-[460px] w-[calc(100%-1rem)] shrink-0 snap-start flex-col justify-between overflow-clip rounded-xl border border-[#eaeaea] px-6 py-4 transition-[transform,border-color] duration-500 hover:-translate-y-1.5 hover:border-black/25 sm:w-[calc(50%-0.5rem)] lg:w-[calc((100%-4rem)/3)]"
                >
                  <div className="flex w-full items-center justify-between">
                    <p className="font-condensed-light text-[32px] leading-[54.092px] tracking-[2px] text-black">
                      {String(i + 1).padStart(2, "0")}
                    </p>
                    <PontosEstoque situacao={produto.situacao} />
                  </div>

                  <img
                    src={produto.foto}
                    alt={produto.nome}
                    loading="lazy"
                    decoding="async"
                    className="min-h-0 w-full flex-1 object-contain py-2 transition-transform duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-105"
                  />

                  <div className="flex w-full flex-col gap-4">
                    <div className="flex w-full items-end justify-between gap-3">
                      <div className="flex min-w-0 flex-col gap-1.5">
                        <p className="font-condensed text-2xl uppercase leading-8 text-black">
                          {produto.nome}
                        </p>
                        <p className="font-condensed-light text-base text-black/40">
                          {produto.chamada}
                        </p>
                      </div>
                      <p className="shrink-0 whitespace-nowrap font-condensed text-[28px] text-black">
                        {produto.preco}
                      </p>
                    </div>

                    <a
                      href={whatsappPeca(loja, produto)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="btn flex items-center justify-center rounded-full bg-black px-4 py-2.5 font-condensed text-lg text-white hover:opacity-80"
                    >
                      {botaoDaSituacao(produto.situacao)}
                    </a>
                  </div>
                </article>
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
        </div>
      </Container>
    </section>
  );
}
