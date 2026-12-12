"use client";

import { useCallback, useEffect, useRef } from "react";
import Container from "./ui/Container";
import type { DepoimentoVitrine } from "@/lib/loja";

/**
 * Recortes da galeria: cada foto tem proporção própria (é o que dá o formato
 * orgânico). As originais são todas 2752x1536 ou retrato, então o
 * enquadramento vem do `object-cover` sobre estas caixas.
 *
 * Todas alinhadas pelo centro — a variedade vem da sequência de proporções,
 * que evita de propósito o ritmo "em pé, deitada, em pé": há duas paisagens
 * seguidas, um quadrado e alturas que não se repetem.
 */
const FOTOS = [
  { src: "/images/g-1.webp", w: 398, h: 252 },
  { src: "/images/g-3.webp", w: 286, h: 196 },
  { src: "/images/g-2.webp", w: 268, h: 356 },
  { src: "/images/g-7.webp", w: 466, h: 268 },
  { src: "/images/g-4.webp", w: 252, h: 330 },
  { src: "/images/g-8.webp", w: 288, h: 288 },
  { src: "/images/g-6.webp", w: 300, h: 396 },
  { src: "/images/g-5.webp", w: 372, h: 232 },
];

/** Altura da faixa: a maior foto, com uma folga mínima. */
const ALTURA_FAIXA = 412;

/** `--escala` é definida por breakpoint em globals.css (.galeria). */
const ESCALA = "var(--escala)";

function Estrela() {
  return (
    <svg width="20" height="20" viewBox="0 0 20 20" fill="none" aria-hidden>
      <path
        d="M6.56251 5.62172L10 1.10881L13.4375 5.62172L18.8494 7.44214L15.4054 12.2178L15.5433 17.5848L10 16.003L4.45668 17.5848L4.59459 12.1969L1.17147 7.44214L6.56251 5.62172Z"
        fill="black"
      />
    </svg>
  );
}

function Faixa({ ariaHidden }: { ariaHidden?: boolean }) {
  return (
    <div
      className="flex shrink-0 items-center gap-4 pr-4 md:gap-8 md:pr-8"
      aria-hidden={ariaHidden}
    >
      {FOTOS.map(({ src, w, h }, i) => (
        <div
          key={`${src}-${i}`}
          className="relative shrink-0 overflow-hidden"
          style={{
            width: `calc(${w}px * ${ESCALA})`,
            height: `calc(${h}px * ${ESCALA})`,
          }}
        >
          <img
            src={src}
            alt=""
            loading="lazy"
            decoding="async"
            draggable={false}
            className="absolute inset-0 size-full select-none object-cover"
          />
        </div>
      ))}
    </div>
  );
}

export default function GaleriaFeedbacks({ depoimentos }: { depoimentos: DepoimentoVitrine[] }) {
  const trilhoRef = useRef<HTMLDivElement>(null);

  const taxaAtual = useRef(1);
  const taxaAlvo = useRef(1);
  const quadro = useRef<number | null>(null);

  /**
   * No hover a faixa desacelera em vez de parar — parar dá impressão de
   * travamento. A mudança é interpolada quadro a quadro para o ritmo cair
   * de forma gradual, e não de uma vez.
   */
  const velocidade = useCallback((destino: number) => {
    taxaAlvo.current = destino;
    if (quadro.current !== null) return;

    const passo = () => {
      const alvo = taxaAlvo.current;
      const proxima = taxaAtual.current + (alvo - taxaAtual.current) * 0.08;
      const chegou = Math.abs(alvo - proxima) < 0.004;
      taxaAtual.current = chegou ? alvo : proxima;

      trilhoRef.current?.getAnimations().forEach((a) => {
        a.playbackRate = taxaAtual.current;
      });

      quadro.current = chegou ? null : requestAnimationFrame(passo);
    };

    quadro.current = requestAnimationFrame(passo);
  }, []);

  useEffect(
    () => () => {
      if (quadro.current !== null) cancelAnimationFrame(quadro.current);
    },
    [],
  );

  return (
    <section id="galeria" className="w-full overflow-hidden bg-white">
      <div className="flex flex-col items-center gap-14 py-20 md:gap-20 md:py-28 lg:gap-24 lg:py-32">
        <Container>
          <h2
            data-anim="titulo"
            className="text-center font-condensed-light text-[clamp(2rem,6.5vw,6rem)] uppercase tracking-[-2px] text-black"
          >
            PARA VER E SE INSPIRAR
          </h2>
        </Container>

        {/* Faixa infinita: o trilho é duplicado e desliza -50%, então o
            emenda fica invisível. Pausa no hover. */}
        <div
          className="galeria w-full overflow-hidden"
          style={{ height: `calc(${ALTURA_FAIXA}px * ${ESCALA})` }}
          onMouseEnter={() => velocidade(0.45)}
          onMouseLeave={() => velocidade(1)}
        >
          <div
            ref={trilhoRef}
            className="galeria-trilho flex h-full w-max items-center"
            style={{ "--dur": "70s" } as React.CSSProperties}
          >
            <Faixa />
            <Faixa ariaHidden />
          </div>
        </div>

        <Container>
          <div
            data-anim="grupo"
            className="grid w-full grid-cols-1 gap-8 sm:grid-cols-2 lg:grid-cols-4 lg:gap-16"
          >
            {depoimentos.map(({ id, nome, texto, estrelas }) => (
              <div
                key={id}
                className="flex flex-col items-start gap-5 border-b-2 border-black pb-8 lg:gap-6"
              >
                <img
                  src="/images/aspas.svg"
                  alt=""
                  className="h-[31px] w-[29px]"
                />
                <cite className="font-condensed text-2xl uppercase not-italic leading-8 text-black lg:text-[32px]">
                  {nome}
                </cite>
                <blockquote className="font-condensed-light text-base text-black">
                  {texto}
                </blockquote>
                <div
                  className="flex items-center gap-2"
                  aria-label={`${estrelas} de 5 estrelas`}
                >
                  {Array.from({ length: estrelas }, (_, i) => (
                    <Estrela key={i} />
                  ))}
                </div>
              </div>
            ))}
          </div>
        </Container>
      </div>
    </section>
  );
}
