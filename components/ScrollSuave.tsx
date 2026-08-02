"use client";

import { useEffect } from "react";

/** Fração do caminho que falta percorrida a cada quadro. */
const APROXIMACAO = 0.11;
/** Abaixo disso a rolagem é dada por encerrada, em px. */
const PARADA = 0.4;

/** Uma "linha" e uma "página" de roda, para normalizar `deltaMode`. */
const LINHA = 16;

/**
 * Rolagem com inércia: a roda do mouse alimenta um alvo e a página persegue
 * esse alvo quadro a quadro.
 *
 * De propósito **não** move a página por transform num wrapper (o truque
 * comum das bibliotecas de smooth scroll): isso quebraria o `sticky` da hero
 * e o `fixed` da navbar. Aqui quem rola continua sendo a janela, então tudo
 * que depende de scroll nativo — sticky, âncoras, ScrollTrigger — segue
 * funcionando.
 */
export default function ScrollSuave() {
  useEffect(() => {
    const fino = window.matchMedia("(pointer: fine)");
    const quieto = window.matchMedia("(prefers-reduced-motion: reduce)");
    // No touch a rolagem nativa já tem inércia própria — mexer só atrapalha.
    if (!fino.matches || quieto.matches) return;

    let alvo = window.scrollY;
    let atual = alvo;
    let quadro: number | null = null;

    const limite = () =>
      document.documentElement.scrollHeight - window.innerHeight;

    const passo = () => {
      atual += (alvo - atual) * APROXIMACAO;
      if (Math.abs(alvo - atual) < PARADA) {
        atual = alvo;
        quadro = null;
      } else {
        quadro = requestAnimationFrame(passo);
      }
      // `instant` é obrigatório: o html tem `scroll-behavior: smooth` (para as
      // âncoras), e sem isso cada quadro viraria uma rolagem animada em cima
      // da outra — a inércia daqui brigaria com a do navegador.
      window.scrollTo({ top: atual, behavior: "instant" });
    };

    /** O gesto é de quem está embaixo do ponteiro, se aquilo rolar sozinho. */
    const temRolagemPropria = (origem: EventTarget | null) => {
      let el = origem instanceof Element ? origem : null;
      while (el && el !== document.body && el !== document.documentElement) {
        const estilo = getComputedStyle(el);
        const rolaX =
          /auto|scroll/.test(estilo.overflowX) &&
          el.scrollWidth > el.clientWidth + 1;
        const rolaY =
          /auto|scroll/.test(estilo.overflowY) &&
          el.scrollHeight > el.clientHeight + 1;
        if (rolaX || rolaY) return true;
        el = el.parentElement;
      }
      return false;
    };

    const aoGirar = (e: WheelEvent) => {
      if (e.ctrlKey) return; // zoom do navegador
      if (temRolagemPropria(e.target)) return;

      const passoDelta =
        e.deltaMode === 1
          ? e.deltaY * LINHA
          : e.deltaMode === 2
            ? e.deltaY * window.innerHeight
            : e.deltaY;

      e.preventDefault();
      alvo = Math.min(Math.max(0, alvo + passoDelta), limite());

      if (quadro === null) {
        atual = window.scrollY;
        quadro = requestAnimationFrame(passo);
      }
    };

    // Teclado, barra de rolagem e âncoras rolam por fora daqui: o alvo tem
    // que acompanhar, senão o próximo giro da roda daria um salto.
    const aoRolar = () => {
      if (quadro === null) {
        alvo = window.scrollY;
        atual = alvo;
      }
    };

    window.addEventListener("wheel", aoGirar, { passive: false });
    window.addEventListener("scroll", aoRolar, { passive: true });

    return () => {
      window.removeEventListener("wheel", aoGirar);
      window.removeEventListener("scroll", aoRolar);
      if (quadro !== null) cancelAnimationFrame(quadro);
    };
  }, []);

  return null;
}
