"use client";

import { useState } from "react";
import Container from "./ui/Container";
import SetaCarrossel from "./ui/SetaCarrossel";
import { useCarrossel } from "./ui/useCarrossel";
import { CATALOGO } from "@/lib/produtos";
import { whatsappKit } from "@/lib/site";

export default function MonteSeuKit() {
  const [escolhidos, setEscolhidos] = useState<string[]>([]);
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

  const alternar = (nome: string) =>
    setEscolhidos((atual) =>
      atual.includes(nome)
        ? atual.filter((n) => n !== nome)
        : [...atual, nome],
    );

  const itens = CATALOGO.filter((p) => escolhidos.includes(p.nome));
  const quantidade = itens.length;
  const temDesconto = quantidade >= 3;

  const rotuloBotao =
    quantidade === 0
      ? "QUERO GARANTIR MEUS PRODUTOS"
      : temDesconto
        ? `GARANTIR ${quantidade} PEÇAS COM DESCONTO`
        : `GARANTIR ${quantidade} ${quantidade === 1 ? "PEÇA" : "PEÇAS"}`;

  return (
    <section id="kit" className="w-full bg-white">
      <Container className="flex flex-col gap-10 py-20 md:gap-14 md:py-28 lg:flex-row lg:items-stretch lg:gap-24 lg:py-32">
        {/* Coluna de texto */}
        <div className="flex flex-col items-start justify-between gap-8 lg:w-[577px] lg:shrink-0">
          <div
            className="flex w-full flex-col items-start gap-6 md:gap-8"
            data-anim="grupo"
          >
            <h2 className="font-condensed-light text-[clamp(2rem,4.4vw,4rem)] uppercase leading-[1] tracking-[-2px] text-black lg:max-w-[478px] lg:leading-[64px]">
              MONTE SEU KIT personalizado
            </h2>
            <img
              src="/images/catalogo-line.svg"
              alt=""
              className="h-0.5 w-[59px]"
            />
            <p className="font-condensed-light text-xl text-black md:text-2xl lg:max-w-[492px] lg:text-[32px]">
              Escolha suas peças favoritas, marque-as e{" "}
              <span className="font-condensed">garanta um desconto especial</span>{" "}
              na compra de 3 ou mais produtos.
            </p>
          </div>

          <div className="flex w-full flex-col items-start gap-3">
            {quantidade > 0 && (
              <p
                aria-live="polite"
                className="font-condensed-light text-lg text-black/60"
              >
                {quantidade} {quantidade === 1 ? "peça selecionada" : "peças selecionadas"}
                {temDesconto && (
                  <span className="font-condensed text-black">
                    {" "}
                    · desconto liberado
                  </span>
                )}
              </p>
            )}

            <a
              href={whatsappKit(itens)}
              target="_blank"
              rel="noopener noreferrer"
              className="btn flex h-16 items-center justify-center rounded-full bg-black px-8 text-center font-condensed text-lg text-[#eaeaea] hover:opacity-80 md:h-20 md:px-12 md:text-2xl lg:text-[32px]"
            >
              {rotuloBotao}
            </a>
          </div>
        </div>

        {/* Carrossel de peças selecionáveis */}
        <div className="flex min-w-px flex-1 flex-col gap-6">
          <div className="flex items-center gap-4">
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
              /* Ver o comentário equivalente no catálogo: sem travar o eixo
                 vertical, o trilho ganha um scroll interno próprio. */
              className="flex min-w-px flex-1 snap-x snap-mandatory gap-4 overflow-x-auto overflow-y-hidden scroll-smooth [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
            >
              {CATALOGO.map((produto) => {
                const marcado = escolhidos.includes(produto.nome);
                return (
                  <button
                    key={produto.nome}
                    type="button"
                    role="checkbox"
                    aria-checked={marcado}
                    onClick={() => alternar(produto.nome)}
                    /* No desktop a coluna do carrossel é estreita: com 3 cards
                       cada um ficava fino demais e a peça sumia no meio do
                       branco. Dois cards no `lg` devolvem largura à foto. */
                    className={`group relative flex h-[300px] w-[calc(50%-0.5rem)] shrink-0 snap-start flex-col items-start gap-3 overflow-clip rounded-xl border p-4 text-left transition-colors duration-300 md:h-[380px] md:w-[calc(33.333%-0.667rem)] lg:h-[420px] lg:w-[calc(50%-0.5rem)] ${
                      marcado
                        ? "border-black bg-black/[0.03]"
                        : "border-[#eaeaea] hover:border-black/30"
                    }`}
                  >
                    <span className="relative z-10 flex flex-col items-start gap-3">
                      <svg
                        width="16"
                        height="16"
                        viewBox="0 0 16 16"
                        fill="none"
                        aria-hidden
                      >
                        <circle
                          cx="8"
                          cy="8"
                          r="7.75"
                          stroke="black"
                          strokeWidth="0.5"
                        />
                        {marcado && <circle cx="8" cy="8" r="3.33333" fill="black" />}
                      </svg>
                      <span className="font-condensed-light text-xl leading-6 tracking-[2px] text-black lg:text-2xl">
                        {produto.nome.toUpperCase()}
                      </span>
                    </span>

                    {/* A foto ocupa o card inteiro (o título fica por cima, em
                        z-10) e cresce a partir da base: com `object-contain`
                        num card alto e estreito ela encolhia para caber e
                        deixava um vazio entre o título e a peça. `origin-bottom`
                        é o que faz o aumento subir, em vez de descer para fora
                        do card. */}
                    <span className="pointer-events-none absolute inset-0 block">
                      <img
                        src={produto.foto}
                        alt=""
                        loading="lazy"
                        decoding="async"
                        className="absolute inset-0 size-full origin-bottom scale-[1.45] object-contain object-bottom transition-transform duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-[1.55] md:scale-[1.35] md:group-hover:scale-[1.45]"
                      />
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="hidden md:block">
              <SetaCarrossel
                direcao="proximo"
                onClick={() => andar(1)}
                desabilitada={noFim}
              />
            </div>
          </div>

          <div className="flex items-center justify-center gap-2">
            {Array.from({ length: paginas }, (_, i) => (
              <button
                key={i}
                type="button"
                onClick={() => irParaPagina(i)}
                aria-label={`Ir para a página ${i + 1}`}
                aria-current={i === pagina}
                className={`h-2 rounded-full transition-all ${
                  i === pagina ? "w-6 bg-black" : "w-2 bg-black/20"
                }`}
              />
            ))}
          </div>
        </div>
      </Container>
    </section>
  );
}
