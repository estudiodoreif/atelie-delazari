"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";

const CHAVE = "plani:tela-anterior";

/** Guarda a tela anterior (só o caminho) para o feedback saber de onde a pessoa veio. Fica no próprio navegador. */
export function MemoriaDeTela() {
  const caminho = usePathname();
  useEffect(() => {
    return () => {
      try {
        sessionStorage.setItem(CHAVE, caminho);
      } catch {
        // Sem armazenamento: o feedback vai sem a tela.
      }
    };
  }, [caminho]);
  return null;
}

export function telaAnterior(): string | undefined {
  try {
    return sessionStorage.getItem(CHAVE) ?? undefined;
  } catch {
    return undefined;
  }
}
