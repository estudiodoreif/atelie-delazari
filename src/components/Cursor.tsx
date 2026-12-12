"use client";

import { useEffect, useRef } from "react";

/** O quanto o anel encosta no ponto a cada quadro — quanto menor, mais atraso. */
const APROXIMACAO = 0.18;

/** Elementos que fazem o anel abrir. */
const INTERATIVOS = 'a, button, [role="checkbox"], input, textarea, select, label';

/**
 * Cursor do site: um ponto que gruda no ponteiro e um anel que chega com
 * atraso. Os dois são brancos em `mix-blend-mode: difference`, então
 * aparecem pretos no fundo claro e brancos sobre foto ou bloco preto, sem
 * precisar saber o que tem embaixo.
 *
 * Os dois nós são sempre renderizados (invisíveis e sem eventos): quem decide
 * se o cursor existe é o efeito, e ele precisa das refs já montadas. Só entra
 * em cena onde há ponteiro fino — no touch não há cursor do sistema para
 * substituir, e esconder o do tablet deixaria o usuário sem nada.
 */
export default function Cursor() {
  const pontoRef = useRef<HTMLDivElement>(null);
  const anelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const ponto = pontoRef.current;
    const anel = anelRef.current;
    if (!ponto || !anel) return;
    if (!window.matchMedia("(pointer: fine)").matches) return;

    document.documentElement.classList.add("cursor-proprio");

    let x = window.innerWidth / 2;
    let y = window.innerHeight / 2;
    let ax = x;
    let ay = y;
    let visivel = false;

    const passo = () => {
      ax += (x - ax) * APROXIMACAO;
      ay += (y - ay) * APROXIMACAO;
      anel.style.translate = `${ax}px ${ay}px`;
      quadro = requestAnimationFrame(passo);
    };

    const aoMover = (e: PointerEvent) => {
      x = e.clientX;
      y = e.clientY;
      ponto.style.translate = `${x}px ${y}px`;

      if (!visivel) {
        visivel = true;
        // Aparece já no lugar certo, sem deslizar do centro da tela.
        ax = x;
        ay = y;
        anel.style.translate = `${x}px ${y}px`;
        ponto.dataset.visivel = "sim";
        anel.dataset.visivel = "sim";
      }

      const alvo = e.target as Element | null;
      if (alvo?.closest?.(INTERATIVOS)) anel.dataset.sobre = "sim";
      else delete anel.dataset.sobre;
    };

    const aoSair = () => {
      visivel = false;
      delete ponto.dataset.visivel;
      delete anel.dataset.visivel;
    };

    let quadro = requestAnimationFrame(passo);
    window.addEventListener("pointermove", aoMover, { passive: true });
    document.addEventListener("pointerleave", aoSair);
    window.addEventListener("blur", aoSair);

    return () => {
      cancelAnimationFrame(quadro);
      window.removeEventListener("pointermove", aoMover);
      document.removeEventListener("pointerleave", aoSair);
      window.removeEventListener("blur", aoSair);
      document.documentElement.classList.remove("cursor-proprio");
    };
  }, []);

  return (
    <>
      <div ref={anelRef} className="cursor-anel" aria-hidden />
      <div ref={pontoRef} className="cursor-ponto" aria-hidden />
    </>
  );
}
