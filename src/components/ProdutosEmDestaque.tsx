"use client";

import Link from "next/link";
import { useCallback, useRef, useState } from "react";
import Container from "./ui/Container";
import { whatsappLink, type LojaVitrine, type ProdutoVitrine } from "@/lib/loja";

const DURACAO = 6; // segundos por slide
const ARRASTO_MINIMO = 60; // px para trocar de slide ao soltar

export default function ProdutosEmDestaque({ destaques, loja }: { destaques: ProdutoVitrine[]; loja: LojaVitrine }) {
  const [indice, setIndice] = useState(0);
  const [arrastando, setArrastando] = useState(false);
  const [offset, setOffset] = useState(0); // deslocamento em px durante o arrasto
  const trilhoRef = useRef<HTMLDivElement>(null);
  const arrasto = useRef({ ativo: false, x0: 0, dx: 0 });

  const total = destaques.length;

  const irPara = useCallback(
    (i: number) => {
      setIndice(((i % total) + total) % total);
      setOffset(0);
    },
    [total],
  );

  const aoPressionar = (e: React.PointerEvent) => {
    // Deixa passar cliques em links e botões.
    if ((e.target as HTMLElement).closest("a,button")) return;
    arrasto.current = { ativo: true, x0: e.clientX, dx: 0 };
    setArrastando(true);
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const aoMover = (e: React.PointerEvent) => {
    const a = arrasto.current;
    if (!a.ativo) return;
    a.dx = e.clientX - a.x0;
    // Resistência nas pontas, já que o arrasto não é circular.
    const nasPontas =
      (indice === 0 && a.dx > 0) || (indice === total - 1 && a.dx < 0);
    setOffset(nasPontas ? a.dx * 0.35 : a.dx);
  };

  const aoSoltar = () => {
    const a = arrasto.current;
    if (!a.ativo) return;
    a.ativo = false;
    setArrastando(false);

    if (a.dx <= -ARRASTO_MINIMO && indice < total - 1) irPara(indice + 1);
    else if (a.dx >= ARRASTO_MINIMO && indice > 0) irPara(indice - 1);
    else setOffset(0);
  };

  return (
    <section id="destaques" className="w-full bg-white">
      <Container className="py-6 md:py-10 lg:py-16">
        {/* `group` + `peer` controlam a pausa da barra no hover e no arrasto. */}
        <div
          data-anim="escala"
          className="group relative overflow-hidden rounded-[20px]"
        >
          <div
            ref={trilhoRef}
            onPointerDown={aoPressionar}
            onPointerMove={aoMover}
            onPointerUp={aoSoltar}
            onPointerCancel={aoSoltar}
            className={`slide-track flex cursor-grab touch-pan-y active:cursor-grabbing ${
              arrastando ? "" : "transition-transform duration-700 ease-out"
            }`}
            style={{
              transform: `translate3d(calc(${-100 * indice}% + ${offset}px), 0, 0)`,
            }}
          >
            {destaques.map((produto, i) => (
              <div
                key={produto.id}
                className="relative flex min-h-[560px] w-full shrink-0 flex-col items-start justify-center gap-8 p-6 md:p-10 lg:h-[640px] lg:min-h-0 lg:gap-16 lg:p-16"
                aria-hidden={i !== indice}
              >
                <img
                  src={produto.fundo ?? undefined}
                  alt=""
                  loading={i === 0 ? "eager" : "lazy"}
                  decoding="async"
                  draggable={false}
                  className="pointer-events-none absolute inset-0 size-full max-w-none select-none object-cover"
                />
                <div
                  aria-hidden
                  className="pointer-events-none absolute inset-0"
                  style={{
                    backgroundImage:
                      "linear-gradient(223.92519970741964deg, rgba(0, 0, 0, 0) 39.132%, rgb(0, 0, 0) 101.19%)",
                  }}
                />

                {/* Altura fixa (e não `aspect-ratio`): a foto tem proporção
                    própria e, solta, esticava o card de cada produto. */}
                <div className="relative flex h-[420px] w-full shrink-0 flex-col overflow-clip rounded-xl bg-white p-5 md:h-[480px] md:max-w-[380px] md:p-6 lg:h-[532px] lg:w-[437px] lg:max-w-[437px]">
                  <div className="flex flex-col items-start gap-3 md:gap-4">
                    <span className="rounded-full bg-black px-4 py-2 font-condensed-light text-sm leading-none tracking-[2px] text-white md:text-base">
                      EM DESTAQUE
                    </span>
                    <div className="flex flex-col gap-1">
                      <p className="font-condensed text-[26px] uppercase leading-none text-black md:text-[32px] lg:text-[36px]">
                        {produto.nome}
                      </p>
                      <p className="font-condensed-light text-sm text-black/40 md:text-base lg:text-lg">
                        {produto.madeira}
                      </p>
                    </div>
                  </div>

                  {/* Caixa própria para a foto: isola a proporção da imagem
                      do cálculo de altura do card. */}
                  <div className="relative min-h-0 w-full flex-1 py-3">
                    <img
                      src={produto.foto}
                      alt={produto.nome}
                      loading={i === 0 ? "eager" : "lazy"}
                      decoding="async"
                      draggable={false}
                      className="absolute inset-0 size-full select-none object-contain"
                    />
                  </div>

                  <div className="flex flex-col gap-3">
                    <div className="flex items-end justify-between gap-3">
                      <p className="font-condensed text-[28px] leading-none text-black md:text-[32px]">
                        {produto.preco}
                      </p>
                      <Link
                        href={`/catalogo/${produto.slug}`}
                        tabIndex={i === indice ? undefined : -1}
                        className="font-condensed-light text-base tracking-[1px] text-black underline underline-offset-4 hover:opacity-60"
                      >
                        VER DETALHES
                      </Link>
                    </div>
                    <a
                      href={whatsappLink(loja, produto.nome)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="btn flex items-center justify-center rounded-full bg-black px-6 py-2.5 font-condensed text-lg text-white hover:opacity-80 md:text-xl"
                    >
                      QUERO COMPRAR
                    </a>
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* Indicador editorial: numeração com zero à esquerda (como no
              catálogo) e uma régua fina que preenche com o tempo. */}
          <div className="absolute inset-x-0 bottom-5 flex justify-center px-6 md:bottom-8 md:justify-end md:px-8 lg:bottom-10 lg:px-10">
            <div className="flex items-center gap-4">
              <span className="font-condensed text-xl leading-none text-white tabular-nums md:text-2xl">
                {String(indice + 1).padStart(2, "0")}
              </span>

              <div className="flex items-center gap-2">
                {destaques.map((produto, i) => (
                  <button
                    key={produto.id}
                    type="button"
                    onClick={() => irPara(i)}
                    aria-label={`Ver ${produto.nome}`}
                    aria-current={i === indice}
                    className={`h-px transition-[width,background-color] duration-500 ${
                      i === indice
                        ? "w-16 bg-white/30 md:w-20"
                        : "w-6 bg-white/30 hover:bg-white/60 md:w-8"
                    }`}
                  >
                    {i === indice && (
                      <span
                        // `key` reinicia a animação a cada troca de slide
                        key={indice}
                        onAnimationEnd={() => irPara(indice + 1)}
                        className="block h-full w-full origin-left bg-white [animation:preencher-barra_var(--dur)_linear_forwards] group-hover:[animation-play-state:paused] motion-reduce:[animation:none]"
                        style={
                          {
                            "--dur": `${DURACAO}s`,
                            animationPlayState: arrastando
                              ? "paused"
                              : undefined,
                          } as React.CSSProperties
                        }
                      />
                    )}
                  </button>
                ))}
              </div>

              <span className="font-condensed-light text-xl leading-none text-white/50 tabular-nums md:text-2xl">
                {String(total).padStart(2, "0")}
              </span>
            </div>
          </div>
        </div>
      </Container>
    </section>
  );
}
