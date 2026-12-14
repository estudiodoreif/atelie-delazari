"use client";

import { useEffect, useRef, useState } from "react";
import OrbitaProdutos, { PECAS_DA_ORBITA } from "./OrbitaProdutos";
import { marcarPreloaderVisto, marcarPronto, preloaderJaVisto } from "@/lib/preloader";


/** As peças do anel precisam estar prontas antes de mostrar o preloader animado. */
export default function Preloader({ orbita }: { orbita?: string[] }) {
  const PECAS_ORBITA = orbita?.length ? orbita : PECAS_DA_ORBITA;
  const [progresso, setProgresso] = useState(0);
  const [saindo, setSaindo] = useState(false);
  const [oculto, setOculto] = useState(false);
  const encerrado = useRef(false);

  useEffect(() => {
    // Já apareceu neste navegador (ou a navegação veio de outra página do site): entra direto.
    if (preloaderJaVisto()) {
      marcarPronto();
      setOculto(true);
      return;
    }
    // Enquanto carrega, o body não rola.
    document.body.style.overflow = "hidden";

    let atual = 0;
    let carregadas = 0;
    const total = PECAS_ORBITA.length;

    PECAS_ORBITA.forEach((src) => {
      const img = new Image();
      img.onload = img.onerror = () => (carregadas += 1);
      img.src = src;
    });

    const finalizar = () => {
      if (encerrado.current) return;
      encerrado.current = true;
      marcarPreloaderVisto();
      setProgresso(100);
      // Deixa o 100% legível por um instante antes de subir.
      setTimeout(() => setSaindo(true), 450);
      // A hero entra enquanto a cortina ainda sobe — os dois movimentos se
      // sobrepõem, em vez de a página aparecer parada e só então animar.
      setTimeout(marcarPronto, 750);
      setTimeout(() => {
        setOculto(true);
        document.body.style.overflow = "";
      }, 1450);
    };

    // O progresso acompanha o carregamento real, mas nunca trava:
    // avança suavemente e só chega a 100% quando a página está pronta.
    const timer = setInterval(() => {
      const real = (carregadas / total) * 100;
      const pronto = document.readyState === "complete";
      const teto = pronto ? 100 : Math.min(95, real);
      atual = Math.min(teto, atual + Math.max(0.8, (teto - atual) * 0.12));
      setProgresso(Math.floor(atual));
      if (pronto && atual >= 99.5) {
        clearInterval(timer);
        finalizar();
      }
    }, 40);

    // Rede de segurança: nunca prender o usuário na tela de carregamento.
    const limite = setTimeout(() => {
      clearInterval(timer);
      finalizar();
    }, 6000);

    return () => {
      clearInterval(timer);
      clearTimeout(limite);
      document.body.style.overflow = "";
    };
  }, []);

  if (oculto) return null;

  return (
    <div
      aria-hidden={saindo}
      role="status"
      aria-live="polite"
      aria-label={`Carregando ${progresso}%`}
      data-preloader
      className={`fixed inset-0 z-[100] flex items-center justify-center overflow-hidden bg-white transition-transform duration-[900ms] ease-[cubic-bezier(0.76,0,0.24,1)] ${
        saindo ? "-translate-y-full" : "translate-y-0"
      }`}
    >
      <OrbitaProdutos giro="28s" prioridade pecas={PECAS_ORBITA}>
        <span className="font-condensed-light text-[16cqmin] leading-none tracking-[-2px] text-black tabular-nums">
          {progresso} <span className="text-[0.55em]">%</span>
        </span>
      </OrbitaProdutos>
    </div>
  );
}
