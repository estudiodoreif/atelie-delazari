"use client";

import Link from "next/link";
import { HORIZONTES, type Horizonte } from "./horizonte";

/** Seletor de horizonte (decisão 2 do mapa de telas). A última escolha fica num cookie. */
export function AbasHorizonte({ atual }: { atual: Horizonte }) {
  return (
    <nav aria-label="Quantos meses mostrar" className="inline-flex rounded-[12px] bg-nevoa p-1">
      {HORIZONTES.map((h) => (
        <Link
          key={h}
          href={`/painel/dinheiro/meses?h=${h}`}
          scroll={false}
          aria-current={h === atual ? "true" : undefined}
          onClick={() => {
            document.cookie = `horizonte=${h}; path=/; max-age=31536000; samesite=lax`;
          }}
          className="flex min-h-10 items-center rounded-[10px] px-3.5 text-sm font-medium aria-[current=true]:bg-papel aria-[current=true]:font-semibold aria-[current=true]:shadow-cartao"
        >
          {h} meses
        </Link>
      ))}
    </nav>
  );
}
