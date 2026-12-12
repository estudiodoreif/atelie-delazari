"use client";

import { useEffect, useState } from "react";
import Container from "./ui/Container";
import { whatsappLink, type LojaVitrine } from "@/lib/loja";

const INTERVALO = 5000; // ms entre trocas
const TRANSICAO = 800; // deve casar com a duração em globals.css

/** Peças que se revezam sobre o escudo: as do painel (Imagens do site), ou estas. */
const PECAS_PADRAO = [
  { src: "/images/o-4.webp", alt: "Bowl em madeira clara" },
  { src: "/images/p-fruteira.webp", alt: "Fruteira em madeira mel" },
  { src: "/images/p-tabua-queijos.webp", alt: "Tábua de queijos" },
  { src: "/images/p-saleiro.webp", alt: "Saleiro com tampa" },
  { src: "/images/p-cinzeiro.webp", alt: "Cinzeiro em madeira âmbar" },
];

export default function Hero({ loja, pecas }: { loja: LojaVitrine; pecas?: { src: string; alt: string }[] }) {
  const PECAS = pecas?.length ? pecas : PECAS_PADRAO;
  const [indice, setIndice] = useState(0);
  const [anterior, setAnterior] = useState<number | null>(null);

  useEffect(() => {
    const id = setInterval(() => {
      setIndice((i) => {
        setAnterior(i);
        return (i + 1) % PECAS.length;
      });
    }, INTERVALO);
    return () => clearInterval(id);
  }, [PECAS.length]);

  // Descarta a camada que saiu por tempo, e não por `animationend`: com
  // `prefers-reduced-motion` não há animação e o evento nunca dispararia.
  useEffect(() => {
    if (anterior === null) return;
    const id = setTimeout(() => setAnterior(null), TRANSICAO);
    return () => clearTimeout(id);
  }, [anterior]);

  return (
    /* No desktop a altura é fixa: 90svh (descontada a navbar) deixa os 10%
       que sobram anunciarem a foto da seção seguinte. No mobile a altura é a
       do conteúdo — empilhado, ele não caberia numa janela fixa sem apertar
       tudo —, com respiro em cima e embaixo pelo `py`.
       `sticky` porque é a hero que fica parada enquanto a foto sobe por cima;
       quem limita o alcance do sticky é o wrapper em page.tsx. */
    <section
      id="topo"
      className="sticky top-0 z-0 flex w-full items-center overflow-hidden bg-white lg:h-[calc(90svh-var(--navbar-h))]"
    >
      <Container className="flex h-full flex-col items-center justify-center gap-10 py-12 md:gap-12 md:py-16 lg:flex-row lg:gap-16 lg:py-10">
        {/* Texto — centralizado no mobile, alinhado à esquerda a partir de lg */}
        <div className="flex w-full shrink-0 flex-col items-center gap-6 text-center lg:min-w-px lg:flex-1 lg:items-start lg:gap-12 lg:text-left">
          {/* Duas linhas fixas — a quebra é do desenho, não do acaso da
              largura. O corpo é medido em `vw` para "PEÇAS ÚNICAS" caber
              inteira numa linha em qualquer tela. */}
          <h1
            data-hero="titulo"
            className="font-condensed-light text-[clamp(2.5rem,12.5vw,7.5rem)] leading-[0.98] tracking-[-2px] text-black lg:text-[clamp(3.5rem,8.4vw,7.5rem)]"
          >
            <span className="block">PEÇAS ÚNICAS</span>
            <span className="block font-condensed">FEITAS A MÃO</span>
          </h1>

          <div className="flex w-full max-w-[320px] flex-col items-stretch gap-3 sm:max-w-none sm:flex-row sm:justify-center lg:justify-start">
            <a
              data-hero="acao"
              href="#catalogo"
              className="btn flex h-12 items-center justify-center rounded-full bg-black px-7 font-condensed text-base text-[#eaeaea] hover:opacity-80 md:h-16 md:px-10 md:text-2xl lg:h-[70px] lg:text-[28px]"
            >
              VER PRODUTOS
            </a>
            <a
              data-hero="acao"
              href={whatsappLink(loja)}
              target="_blank"
              rel="noopener noreferrer"
              className="btn flex h-12 items-center justify-center rounded-full border border-black px-7 font-condensed text-base text-black hover:bg-black hover:text-white md:h-16 md:px-10 md:text-2xl lg:h-[70px] lg:text-[28px]"
            >
              FAZER ENCOMENDA
            </a>
          </div>
        </div>

        {/* Escudo com a peça em destaque. A caixa tem exatamente a proporção do
            escudo (ver `.hero-arte` em globals.css), então ele preenche os
            quatro cantos sem esticar em eixo nenhum. */}
        <div data-hero="arte" className="hero-arte relative shrink-0">
          <img
            src="/images/escudo.svg"
            alt=""
            aria-hidden
            className="absolute inset-0 h-full w-full"
          />

          {/* Camada das peças, maior que o escudo para a peça passar por cima
              das bordas dele, como no protótipo. `overflow-hidden` contém o
              deslize da troca, que senão vazaria para o texto ao lado. */}
          <div className="hero-peca absolute -inset-x-[14%] -inset-y-[8%] overflow-hidden">
            {PECAS.map((peca, i) => {
              const ativo = i === indice;
              const saindo = i === anterior && !ativo;
              if (!ativo && !saindo) return null;

              return (
                <div
                  key={`${peca.src}-${ativo ? "in" : "out"}-${indice}`}
                  className={`absolute inset-0 ${ativo ? "peca-entra" : "peca-sai"}`}
                  onAnimationEnd={saindo ? () => setAnterior(null) : undefined}
                >
                  <div className="peca-flutua size-full">
                    <img
                      src={peca.src}
                      alt={ativo ? peca.alt : ""}
                      fetchPriority={i === 0 ? "high" : "auto"}
                      decoding="async"
                      draggable={false}
                      className="size-full select-none object-contain p-[16%]"
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </Container>
    </section>
  );
}
