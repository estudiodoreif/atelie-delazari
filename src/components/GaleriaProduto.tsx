"use client";

import { useState } from "react";

/** As fotos da peça: a grande e, com mais de uma, as miniaturas para trocar. */
export default function GaleriaProduto({ fotos, nome }: { fotos: { src: string; alt: string }[]; nome: string }) {
  const [atual, setAtual] = useState(0);
  const foto = fotos[atual];
  return (
    <div className="flex flex-col gap-3 md:gap-4">
      <div className="relative flex aspect-square w-full items-center justify-center overflow-hidden rounded-xl bg-[rgba(234,234,234,0.4)]">
        {foto ? (
          <img key={foto.src} src={foto.src} alt={foto.alt || nome} className="size-full object-contain p-6 md:p-12" decoding="async" />
        ) : (
          <span className="font-condensed-light text-lg text-black/40">Sem foto</span>
        )}
      </div>
      {fotos.length > 1 ? (
        <div className="flex gap-2 overflow-x-auto md:gap-3 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {fotos.map((f, i) => (
            <button
              key={f.src}
              type="button"
              onClick={() => setAtual(i)}
              aria-label={`Foto ${i + 1} de ${fotos.length}`}
              aria-current={i === atual}
              className={`size-20 shrink-0 overflow-hidden rounded-lg border bg-[rgba(234,234,234,0.4)] transition-colors md:size-24 ${
                i === atual ? "border-black" : "border-transparent hover:border-black/30"
              }`}
            >
              <img src={f.src} alt="" loading="lazy" className="size-full object-contain p-2" />
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}
