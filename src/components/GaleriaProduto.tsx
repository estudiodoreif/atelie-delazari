"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

type Foto = { src: string; alt: string };

function Seta({ lado, onClick, className = "" }: { lado: "esq" | "dir"; onClick: () => void; className?: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={lado === "esq" ? "Foto anterior" : "Próxima foto"}
      className={`flex size-11 items-center justify-center rounded-full border border-black/10 bg-white/90 text-black backdrop-blur transition-colors hover:border-black ${className}`}
    >
      <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" aria-hidden>
        <path d={lado === "esq" ? "M10 3L5 8l5 5" : "M6 3l5 5-5 5"} />
      </svg>
    </button>
  );
}

/**
 * Faixa de fotos que rola de lado (arrasta no celular, setas no desktop). Quem rola é a própria faixa, com
 * scroll-snap; o índice atual sai da posição da rolagem, então arrastar e clicar ficam sempre em acordo.
 */
function useFaixa(total: number) {
  const faixa = useRef<HTMLDivElement>(null);
  const [atual, setAtual] = useState(0);
  const irPara = useCallback((i: number, suave = true) => {
    const el = faixa.current;
    if (!el) return;
    const alvo = Math.max(0, Math.min(total - 1, i));
    el.scrollTo({ left: alvo * el.clientWidth, behavior: suave ? "smooth" : "instant" });
  }, [total]);
  useEffect(() => {
    const el = faixa.current;
    if (!el) return;
    const rolou = () => setAtual(Math.round(el.scrollLeft / Math.max(1, el.clientWidth)));
    el.addEventListener("scroll", rolou, { passive: true });
    return () => el.removeEventListener("scroll", rolou);
  }, []);
  return { faixa, atual, irPara };
}

const classeFaixa =
  "flex size-full snap-x snap-mandatory overflow-x-auto overscroll-x-contain [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden";

/** As fotos em tela cheia: fundo branco, foto grande, setas e Esc. */
function TelaCheia({ fotos, nome, inicio, aoFechar }: { fotos: Foto[]; nome: string; inicio: number; aoFechar: () => void }) {
  const { faixa, atual, irPara } = useFaixa(fotos.length);
  const atualRef = useRef(atual);
  atualRef.current = atual;
  useEffect(() => {
    irPara(inicio, false);
    const html = document.documentElement;
    html.style.overflow = "hidden";
    const tecla = (e: KeyboardEvent) => {
      if (e.key === "Escape") aoFechar();
      if (e.key === "ArrowRight") irPara(atualRef.current + 1);
      if (e.key === "ArrowLeft") irPara(atualRef.current - 1);
    };
    window.addEventListener("keydown", tecla);
    return () => {
      html.style.overflow = "";
      window.removeEventListener("keydown", tecla);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div role="dialog" aria-modal="true" aria-label={`Fotos de ${nome}`} className="fixed inset-0 z-[70] flex flex-col bg-white">
      <div className="flex items-center justify-between px-6 py-4 md:px-10">
        <p className="font-condensed-light text-lg tracking-[1px] text-black/50">
          {atual + 1} / {fotos.length}
        </p>
        <button type="button" onClick={aoFechar} aria-label="Fechar" className="-mr-2 p-2 text-3xl leading-none text-black">
          ×
        </button>
      </div>
      <div className="relative min-h-0 flex-1">
        <div ref={faixa} className={classeFaixa}>
          {fotos.map((f, i) => (
            <div key={f.src} className="relative size-full shrink-0 snap-center">
              <img src={f.src} alt={f.alt || `${nome}, foto ${i + 1}`} className="absolute inset-0 size-full object-contain p-4 md:p-12" />
            </div>
          ))}
        </div>
        {fotos.length > 1 ? (
          <>
            <Seta lado="esq" onClick={() => irPara(atual - 1)} className="absolute top-1/2 left-4 hidden -translate-y-1/2 md:flex" />
            <Seta lado="dir" onClick={() => irPara(atual + 1)} className="absolute top-1/2 right-4 hidden -translate-y-1/2 md:flex" />
          </>
        ) : null}
      </div>
      <div className="h-6" />
    </div>
  );
}

/**
 * O carrossel de fotos da peça (15/12/2026): a foto grande, que arrasta de lado no celular e tem setas no
 * desktop; as miniaturas embaixo; e um toque na foto abre a tela cheia.
 */
export default function GaleriaProduto({ fotos, nome }: { fotos: Foto[]; nome: string }) {
  const { faixa, atual, irPara } = useFaixa(fotos.length);
  const [cheia, setCheia] = useState<number | null>(null);
  const varias = fotos.length > 1;

  return (
    <div className="flex flex-col gap-3 md:gap-4">
      <div className="group/galeria relative aspect-square w-full overflow-hidden rounded-xl bg-[#f3f3f1]">
        {fotos.length ? (
          <div ref={faixa} className={classeFaixa}>
            {fotos.map((f, i) => (
              <button
                key={f.src}
                type="button"
                onClick={() => setCheia(i)}
                aria-label={`Ampliar a foto ${i + 1}`}
                className="relative size-full shrink-0 snap-center cursor-zoom-in"
              >
                <img
                  src={f.src}
                  alt={f.alt || nome}
                  loading={i === 0 ? "eager" : "lazy"}
                  decoding="async"
                  className="absolute inset-0 size-full object-contain p-8 md:p-14"
                />
              </button>
            ))}
          </div>
        ) : (
          <span className="absolute inset-0 flex items-center justify-center font-condensed-light text-lg text-black/40">Sem foto</span>
        )}

        {varias ? (
          <>
            <Seta lado="esq" onClick={() => irPara(atual - 1)} className={`absolute top-1/2 left-4 hidden -translate-y-1/2 opacity-0 transition-opacity group-hover/galeria:opacity-100 md:flex ${atual === 0 ? "invisible" : ""}`} />
            <Seta lado="dir" onClick={() => irPara(atual + 1)} className={`absolute top-1/2 right-4 hidden -translate-y-1/2 opacity-0 transition-opacity group-hover/galeria:opacity-100 md:flex ${atual === fotos.length - 1 ? "invisible" : ""}`} />
            {/* No celular, os pontos; no desktop, o contador. */}
            <div className="pointer-events-none absolute inset-x-0 bottom-4 flex justify-center gap-1.5 md:hidden">
              {fotos.map((f, i) => (
                <span key={f.src} className={`h-1.5 rounded-full transition-all ${i === atual ? "w-5 bg-black" : "w-1.5 bg-black/25"}`} />
              ))}
            </div>
            <p className="pointer-events-none absolute right-5 bottom-4 hidden font-condensed-light text-base tracking-[1px] text-black/50 md:block">
              {atual + 1} / {fotos.length}
            </p>
          </>
        ) : null}

        {fotos.length ? (
          <span aria-hidden className="pointer-events-none absolute top-4 right-4 flex size-9 items-center justify-center rounded-full bg-white/90 text-black opacity-0 transition-opacity group-hover/galeria:opacity-100">
            <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor">
              <path d="M9.5 2.5h4v4M6.5 13.5h-4v-4M13.5 2.5L9 7M2.5 13.5L7 9" />
            </svg>
          </span>
        ) : null}
      </div>

      {varias ? (
        <div className="hidden gap-3 overflow-x-auto md:flex [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {fotos.map((f, i) => (
            <button
              key={f.src}
              type="button"
              onClick={() => irPara(i)}
              aria-label={`Ver a foto ${i + 1} de ${fotos.length}`}
              aria-current={i === atual}
              className={`size-20 shrink-0 overflow-hidden rounded-lg border bg-[#f3f3f1] transition-colors lg:size-24 ${
                i === atual ? "border-black" : "border-transparent hover:border-black/30"
              }`}
            >
              <img src={f.src} alt="" loading="lazy" className="size-full object-contain p-2" />
            </button>
          ))}
        </div>
      ) : null}

      {/* Direto no body: a coluna da galeria é sticky e prenderia a tela cheia abaixo da navbar. */}
      {cheia != null ? createPortal(<TelaCheia fotos={fotos} nome={nome} inicio={cheia} aoFechar={() => setCheia(null)} />, document.body) : null}
    </div>
  );
}
