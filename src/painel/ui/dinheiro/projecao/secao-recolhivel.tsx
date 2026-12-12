"use client";

import { ChevronDown, ChevronsDownUp, ChevronsUpDown } from "@/painel/ui/dinheiro/simbolos";
import { createContext, useContext, useState, type ReactNode } from "react";
import { COOKIE_ABERTAS } from "./horizonte";

type Recolhidas = {
  recolhidas: Set<string>;
  todas: string[];
  alternar: (chave: string) => void;
  definirTodas: (recolher: boolean) => void;
};

const Contexto = createContext<Recolhidas | null>(null);

function useRecolhidas(): Recolhidas {
  const c = useContext(Contexto);
  if (!c) throw new Error("SecaoRecolhivel e AlternarTodas precisam de ProvedorRecolhidas.");
  return c;
}

/** Guarda quais grupos estão recolhidos. `abertas` vem do cookie; `todas` são as chaves dos grupos da tabela (chavesDaVisao). */
export function ProvedorRecolhidas({ abertas, todas, children }: { abertas: string[]; todas: string[]; children: ReactNode }) {
  const [recolhidas, setRecolhidas] = useState(() => new Set(todas.filter((c) => !abertas.includes(c))));

  function mudar(novas: Set<string>) {
    setRecolhidas(novas);
    const abertasAgora = todas.filter((c) => !novas.has(c));
    document.cookie = `${COOKIE_ABERTAS}=${encodeURIComponent(abertasAgora.join(","))}; path=/; max-age=31536000; samesite=lax`;
  }

  const valor: Recolhidas = {
    recolhidas,
    todas,
    alternar: (chave) => {
      const novas = new Set(recolhidas);
      if (novas.has(chave)) novas.delete(chave);
      else novas.add(chave);
      mudar(novas);
    },
    definirTodas: (recolher) => mudar(new Set(recolher ? todas : [])),
  };
  return <Contexto.Provider value={valor}>{children}</Contexto.Provider>;
}

/** Recolher tudo e Abrir tudo. Cada botão fica desativado quando não teria efeito. */
export function AlternarTodas() {
  const { recolhidas, todas, definirTodas } = useRecolhidas();
  const tudoRecolhido = todas.every((c) => recolhidas.has(c));
  const tudoAberto = recolhidas.size === 0;
  const estilo = "inline-flex min-h-9 items-center gap-1.5 px-2 text-sm font-medium underline-offset-4 enabled:hover:underline disabled:text-cinza";
  return (
    <div className="inline-flex items-center gap-1" role="group" aria-label="Grupos da tabela">
      <button type="button" className={estilo} disabled={tudoRecolhido} onClick={() => definirTodas(true)}>
        <ChevronsDownUp aria-hidden className="size-4" />
        Recolher tudo
      </button>
      <button type="button" className={estilo} disabled={tudoAberto} onClick={() => definirTodas(false)}>
        <ChevronsUpDown aria-hidden className="size-4" />
        Abrir tudo
      </button>
    </div>
  );
}

/**
 * Um grupo da visão geral (Receitas, Fixas, Débito, uma fatura) que abre e fecha como sanfona.
 * Recolhido, fica só a linha do total; os totais continuam somando tudo.
 */
export function SecaoRecolhivel({
  chave,
  titulo,
  totais,
  children,
}: {
  chave: string;
  titulo: string;
  /** As células de total de cada mês, na linha do título. */
  totais: ReactNode;
  children: ReactNode;
}) {
  const { recolhidas, alternar } = useRecolhidas();
  const recolhida = recolhidas.has(chave);

  return (
    <tbody>
      <tr className="[&>*]:border-t [&>*]:border-linha">
        <th scope="rowgroup" className="sticky left-0 z-10 bg-papel py-1 pr-4 text-left text-[0.9375rem] font-semibold">
          <button
            type="button"
            onClick={() => alternar(chave)}
            aria-expanded={!recolhida}
            className="flex min-h-10 w-full items-center gap-1.5 text-left hover:underline hover:underline-offset-4"
          >
            <ChevronDown aria-hidden className={`size-4 shrink-0 transition-transform duration-150 ${recolhida ? "-rotate-90" : ""}`} />
            {titulo}
            <span className="sr-only">{recolhida ? ", recolhido" : ""}</span>
          </button>
        </th>
        {totais}
      </tr>
      {recolhida ? null : children}
    </tbody>
  );
}
