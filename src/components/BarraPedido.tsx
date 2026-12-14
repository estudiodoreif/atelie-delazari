"use client";

import { useEffect, useState } from "react";

/**
 * No celular, quando o botão de pedido sai da tela, uma barra fixa embaixo com o preço e o botão (15/12/2026).
 * Observa o elemento com o id `alvo`; no desktop não aparece (a coluna da peça já acompanha a rolagem).
 */
export default function BarraPedido({ alvo, nome, preco, botao, href }: { alvo: string; nome: string; preco: string; botao: string; href: string }) {
  const [visivel, setVisivel] = useState(false);
  useEffect(() => {
    const el = document.getElementById(alvo);
    if (!el) return;
    const obs = new IntersectionObserver(([e]) => setVisivel(!e.isIntersecting && e.boundingClientRect.top < 0), { threshold: 0 });
    obs.observe(el);
    return () => obs.disconnect();
  }, [alvo]);

  return (
    <div
      aria-hidden={!visivel}
      className={`fixed inset-x-0 bottom-0 z-40 border-t border-black/10 bg-white/95 px-4 pt-3 pb-[max(12px,env(safe-area-inset-bottom))] backdrop-blur transition-transform duration-300 lg:hidden ${
        visivel ? "translate-y-0" : "pointer-events-none translate-y-full"
      }`}
    >
      <div className="flex items-center gap-3">
        <div className="flex min-w-0 flex-1 flex-col">
          <p className="truncate font-condensed text-base uppercase leading-tight text-black">{nome}</p>
          <p className="font-condensed-light text-base text-black/60">{preco}</p>
        </div>
        <a
          href={href}
          target="_blank"
          rel="noopener noreferrer"
          tabIndex={visivel ? 0 : -1}
          className="btn shrink-0 rounded-full bg-black px-5 py-2.5 font-condensed text-base text-white"
        >
          {botao}
        </a>
      </div>
    </div>
  );
}
