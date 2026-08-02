"use client";

import { useEffect } from "react";
import { aoLiberar, marcarPronto } from "@/lib/preloader";

/**
 * Motor de animação do site — um único ponto que lê o DOM e ativa o GSAP.
 *
 * As seções não importam GSAP: elas só marcam os elementos com atributos, e
 * quem sabe animar é este componente. Assim o GSAP fica num chunk só, carregado
 * depois da primeira pintura, e nenhuma seção precisa virar client component
 * só por causa de animação.
 *
 * Vocabulário:
 *   data-anim="sobe"    entra de baixo, com fade (padrão)
 *   data-anim="titulo"  cortina: o texto é revelado de baixo para cima
 *   data-anim="grupo"   anima os filhos diretos em cascata
 *   data-anim="escala"  entra crescendo, para blocos grandes
 *   data-anim-atraso    atraso em segundos
 *   data-parallax="-23" desloca em yPercent enquanto a caixa-mãe passa na tela
 *   data-hero="..."     entra na linha do tempo da hero, após o preloader
 *   data-navbar         cabeçalho que some ao descer e volta ao subir
 */

const SUAVE = "power3.out";

/** Cortina do reveal de título: fechada esconde o texto por baixo. */
const CORTINA_FECHADA = "inset(-8% -4% 100% -4%)";
const CORTINA_ABERTA = "inset(-8% -4% -8% -4%)";

/**
 * Propriedades devolvidas ao CSS quando a entrada termina. Sem isso o GSAP
 * deixa `transform` inline no elemento e os hovers em Tailwind
 * (`hover:-translate-y-*`, `group-hover:scale-*`) param de funcionar.
 */
const LIMPAR = "clipPath,transform,opacity";

/** Distância do topo a partir da qual a navbar pode se esconder. */
const LIMITE_NAVBAR = 140;

export default function Motion() {
  useEffect(() => {
    let cancelado = false;
    let limpar: (() => void) | undefined;

    (async () => {
      const [{ default: gsap }, { ScrollTrigger }] = await Promise.all([
        import("gsap"),
        import("gsap/ScrollTrigger"),
      ]);
      if (cancelado) return;

      gsap.registerPlugin(ScrollTrigger);

      // ---- Navbar: some ao descer, reaparece ao subir ----------------------
      // O estado vai num data-attribute, e não numa classe: a classe seria
      // sobrescrita no próximo render do React, que é dono do `className`.
      const cabecalho = document.querySelector<HTMLElement>("[data-navbar]");
      const navbar = cabecalho
        ? ScrollTrigger.create({
            start: 0,
            end: "max",
            onUpdate: (self) => {
              const esconder =
                self.direction === 1 &&
                self.scroll() > LIMITE_NAVBAR &&
                cabecalho.dataset.menu !== "aberto";
              if (esconder) cabecalho.dataset.oculta = "sim";
              else delete cabecalho.dataset.oculta;
            },
          })
        : null;

      // ---- Parallax --------------------------------------------------------
      // Fora do matchMedia de movimento: é um deslocamento contínuo preso ao
      // scroll, não uma animação autônoma. Ainda assim é desligado quando o
      // usuário pede menos movimento (ver o matchMedia abaixo).
      const mm = gsap.matchMedia();

      mm.add("(prefers-reduced-motion: no-preference)", () => {
        gsap.utils.toArray<HTMLElement>("[data-parallax]").forEach((el) => {
          const destino = parseFloat(el.dataset.parallax || "-20");
          gsap.fromTo(
            el,
            { yPercent: 0 },
            {
              yPercent: destino,
              ease: "none",
              scrollTrigger: {
                trigger: el.closest("[data-parallax-caixa]") || el.parentElement,
                start: "top bottom",
                end: "bottom top",
                scrub: 0.5,
              },
            },
          );
        });

        // ---- Entradas por scroll ------------------------------------------
        gsap.utils.toArray<HTMLElement>("[data-anim]").forEach((el) => {
          const tipo = el.dataset.anim || "sobe";
          const atraso = parseFloat(el.dataset.animAtraso || "0");
          const gatilho = { trigger: el, start: "top 88%", once: true };

          if (tipo === "grupo") {
            gsap.from(gsap.utils.toArray<HTMLElement>(el.children), {
              opacity: 0,
              y: 44,
              duration: 0.9,
              ease: SUAVE,
              stagger: 0.09,
              delay: atraso,
              clearProps: LIMPAR,
              scrollTrigger: gatilho,
            });
            return;
          }

          if (tipo === "titulo") {
            gsap.fromTo(
              el,
              { opacity: 0, y: 30, clipPath: CORTINA_FECHADA },
              {
                opacity: 1,
                y: 0,
                clipPath: CORTINA_ABERTA,
                duration: 1.1,
                ease: SUAVE,
                delay: atraso,
                clearProps: LIMPAR,
                scrollTrigger: gatilho,
              },
            );
            return;
          }

          if (tipo === "escala") {
            gsap.from(el, {
              opacity: 0,
              scale: 0.94,
              y: 40,
              duration: 1.1,
              ease: SUAVE,
              delay: atraso,
              clearProps: LIMPAR,
              scrollTrigger: gatilho,
            });
            return;
          }

          gsap.from(el, {
            opacity: 0,
            y: 40,
            duration: 0.9,
            ease: SUAVE,
            delay: atraso,
            clearProps: LIMPAR,
            scrollTrigger: gatilho,
          });
        });

        // ---- Entrada da hero -----------------------------------------------
        // Esconde já, mas só toca quando o preloader sai — senão a animação
        // aconteceria atrás da tela de carregamento.
        const titulo = document.querySelector<HTMLElement>('[data-hero="titulo"]');
        const acoes = gsap.utils.toArray<HTMLElement>('[data-hero="acao"]');
        const arte = document.querySelector<HTMLElement>('[data-hero="arte"]');
        const alvos = [titulo, ...acoes, arte].filter(Boolean) as HTMLElement[];

        if (!alvos.length) return;
        gsap.set(alvos, { opacity: 0 });

        // Rede de segurança: se o preloader não avisar (foi removido, quebrou),
        // a hero aparece assim mesmo em vez de ficar invisível para sempre.
        const resgate = setTimeout(marcarPronto, 4000);

        const cancelarEspera = aoLiberar(() => {
          clearTimeout(resgate);
          const tl = gsap.timeline({ defaults: { ease: SUAVE } });

          if (titulo) {
            tl.fromTo(
              titulo,
              { opacity: 0, y: 44, clipPath: CORTINA_FECHADA },
              {
                opacity: 1,
                y: 0,
                clipPath: CORTINA_ABERTA,
                duration: 1.3,
                clearProps: LIMPAR,
              },
            );
          }
          if (acoes.length) {
            tl.fromTo(
              acoes,
              { opacity: 0, y: 28 },
              { opacity: 1, y: 0, duration: 0.8, stagger: 0.1, clearProps: LIMPAR },
              "-=0.75",
            );
          }
          if (arte) {
            tl.fromTo(
              arte,
              { opacity: 0, scale: 0.92 },
              { opacity: 1, scale: 1, duration: 1.3, clearProps: LIMPAR },
              "-=1.05",
            );
          }

          // A saída do preloader devolve o scroll ao body: as medidas dos
          // gatilhos só valem depois disso.
          ScrollTrigger.refresh();
        });

        return () => {
          clearTimeout(resgate);
          cancelarEspera();
        };
      });

      const aoCarregar = () => ScrollTrigger.refresh();
      window.addEventListener("load", aoCarregar);

      limpar = () => {
        window.removeEventListener("load", aoCarregar);
        navbar?.kill();
        mm.revert();
      };
    })();

    return () => {
      cancelado = true;
      limpar?.();
    };
  }, []);

  return null;
}
