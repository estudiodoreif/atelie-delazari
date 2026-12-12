"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";

/**
 * The months table's sideways scroll (24/11/2026). The Gustavo found the hard cuts ugly: the last month cut
 * in half at the panel's edge, and the first column a seam over the numbers. So the edge where more months
 * wait fades out, the names' column gets a soft shadow only while something scrolls under it, and the table
 * opens with the current month in view.
 */
export function RolagemHorizontal({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const [bordas, setBordas] = useState({ inicio: false, fim: false });

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const medir = () => setBordas({ inicio: el.scrollLeft > 2, fim: el.scrollLeft + el.clientWidth < el.scrollWidth - 2 });
    // The current month, right after the names' column (or as far as it goes).
    const atual = el.querySelector<HTMLElement>("[data-mes-atual]");
    const nomes = el.querySelector<HTMLElement>("thead th");
    if (atual && nomes) el.scrollLeft = Math.max(0, atual.offsetLeft - nomes.offsetWidth - 8);
    medir();
    el.addEventListener("scroll", medir, { passive: true });
    const observador = new ResizeObserver(medir);
    observador.observe(el);
    return () => {
      el.removeEventListener("scroll", medir);
      observador.disconnect();
    };
  }, []);

  return (
    <div className="superficie relative overflow-hidden">
      <div ref={ref} data-rolou={bordas.inicio || undefined} className="rolagem-meses overflow-x-auto pt-1 pb-2">
        {children}
      </div>
      <div
        aria-hidden
        className={`pointer-events-none absolute inset-y-0 right-0 w-20 bg-gradient-to-l from-papel to-transparent transition-opacity duration-200 ${bordas.fim ? "opacity-100" : "opacity-0"}`}
      />
    </div>
  );
}
