"use client";

import { X } from "@/painel/ui/dinheiro/simbolos";
import { useEffect, useRef, type ReactNode } from "react";

/** A gaveta do Lançar, para os formulários de Investimentos: presa ao rodapé no celular, de lado no computador. */
export function Gaveta({ titulo, aberta, aoFechar, children }: { titulo: string; aberta: boolean; aoFechar: () => void; children: ReactNode }) {
  const dialogo = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = dialogo.current;
    if (!d) return;
    if (aberta && !d.open) {
      d.showModal();
      // O autoFocus do React age antes do showModal e se perde; o foco vai para o primeiro campo depois de abrir.
      d.querySelector<HTMLElement>("input:not([type=radio]):not([type=checkbox]):not([type=hidden]), select, textarea")?.focus();
    }
    if (!aberta && d.open) d.close();
  }, [aberta]);
  return (
    <dialog
      ref={dialogo}
      aria-labelledby="gaveta-investimento-titulo"
      onClose={aoFechar}
      onClick={(e) => {
        if (e.target === dialogo.current) aoFechar();
      }}
      className="gaveta vidro m-0 mt-auto max-h-[90dvh] w-full max-w-none overflow-y-auto overscroll-contain rounded-b-none p-0 pb-[env(safe-area-inset-bottom)] text-tinta shadow-folha md:my-3 md:mr-3 md:ml-auto md:h-[calc(100dvh-1.5rem)] md:max-h-[calc(100dvh-1.5rem)] md:w-[28rem] md:rounded-vidro md:pb-0"
    >
      <span aria-hidden className="mx-auto mt-2.5 block h-1.5 w-11 rounded-full bg-linha md:hidden" />
      <div className="flex items-center justify-between px-5 pt-3 pb-1 md:pt-4">
        <h2 id="gaveta-investimento-titulo" className="titulo text-[1.375rem]">
          {titulo}
        </h2>
        <button type="button" onClick={aoFechar} aria-label="Fechar" className="grid size-10 place-items-center rounded-full bg-nevoa hover:bg-verde-claro">
          <X aria-hidden className="size-5" />
        </button>
      </div>
      {aberta ? <div className="px-5 pt-4 pb-6">{children}</div> : null}
    </dialog>
  );
}
