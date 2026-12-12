"use client";

import { Sigma, X } from "@/painel/ui/dinheiro/simbolos";
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type MouseEvent, type ReactNode } from "react";
import { formatarReais } from "@/painel/dinheiro/lib/formato";

/**
 * Soma das células selecionadas, como na barra de status de uma planilha.
 * Ctrl/⌘ + clique (ou Shift + clique) seleciona sem abrir a edição; com "Somar" ligado, o clique simples também seleciona.
 * Esc limpa. Só soma o que está na tela: nada é gravado.
 */
type Contexto = {
  modo: boolean;
  alternarModo: () => void;
  selecao: Map<string, number>;
  alternar: (chave: string, valor: number) => void;
  limpar: () => void;
};

const ContextoSoma = createContext<Contexto | null>(null);

export function ProvedorSoma({ children }: { children: ReactNode }) {
  const [modo, setModo] = useState(false);
  const [selecao, setSelecao] = useState<Map<string, number>>(() => new Map());

  const alternar = useCallback((chave: string, valor: number) => {
    setSelecao((atual) => {
      const nova = new Map(atual);
      if (nova.has(chave)) nova.delete(chave);
      else nova.set(chave, valor);
      return nova;
    });
  }, []);
  const limpar = useCallback(() => setSelecao(new Map()), []);
  // Ao desligar o modo, a seleção vai junto.
  const alternarModo = useCallback(() => {
    if (modo) setSelecao(new Map());
    setModo(!modo);
  }, [modo]);

  useEffect(() => {
    const aoTeclar = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setSelecao(new Map());
      setModo(false);
    };
    window.addEventListener("keydown", aoTeclar);
    return () => window.removeEventListener("keydown", aoTeclar);
  }, []);

  const valor = useMemo(() => ({ modo, alternarModo, selecao, alternar, limpar }), [modo, alternarModo, selecao, alternar, limpar]);
  return (
    <ContextoSoma.Provider value={valor}>
      {children}
      <BarraSoma />
    </ContextoSoma.Provider>
  );
}

/**
 * Para uma célula: se está selecionada e o que fazer no clique.
 * `aoClicar` devolve true quando o clique virou seleção (a célula não deve abrir a edição nem navegar).
 */
export function useCelulaSomavel(chave: string, valor: number) {
  const ctx = useContext(ContextoSoma);
  const selecionada = ctx?.selecao.has(chave) ?? false;
  const aoClicar = (e: MouseEvent) => {
    if (!ctx) return false;
    if (!ctx.modo && !e.metaKey && !e.ctrlKey && !e.shiftKey) return false;
    e.preventDefault();
    ctx.alternar(chave, valor);
    return true;
  };
  return { selecionada, modo: ctx?.modo ?? false, aoClicar };
}

/** Classe da célula selecionada: a faixa verde da marca, com contorno. */
export const classeSelecionada = "bg-verde text-tinta rounded-md";

export function BotaoSomar() {
  const ctx = useContext(ContextoSoma);
  if (!ctx) return null;
  return (
    <button
      type="button"
      onClick={ctx.alternarModo}
      aria-pressed={ctx.modo}
      title="Selecione células para ver a soma. Atalho: Ctrl ou ⌘ + clique."
      className={`inline-flex min-h-9 items-center gap-1.5 rounded-[10px] px-3.5 text-sm font-medium ${ctx.modo ? "bg-verde text-tinta" : "bg-papel shadow-[0_0_0_1px_var(--linha)] hover:bg-verde-claro"}`}
    >
      <Sigma aria-hidden className="size-4" />
      Somar
    </button>
  );
}

function BarraSoma() {
  const ctx = useContext(ContextoSoma);
  if (!ctx) return null;
  const n = ctx.selecao.size;
  const total = [...ctx.selecao.values()].reduce((s, v) => s + v, 0);
  const visivel = n > 0 || ctx.modo;
  return (
    <div aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-[var(--acima-da-barra)] z-40 flex justify-center px-4 lg:bottom-6">
      {visivel ? (
        <div className="vidro pointer-events-auto flex items-center gap-4 py-2.5 pr-2.5 pl-5">
          {n ? (
            <>
              <span className="text-sm text-grafite">
                Soma de {n} {n === 1 ? "item" : "itens"}
              </span>
              <span className="titulo numero text-[1.75rem] leading-none">{formatarReais(total)}</span>
            </>
          ) : (
            <span className="text-sm text-grafite">Clique nos valores para somar.</span>
          )}
          <button
            type="button"
            onClick={() => (n ? ctx.limpar() : ctx.alternarModo())}
            className="inline-flex min-h-9 items-center gap-1.5 rounded-[10px] bg-papel px-3.5 text-sm font-medium shadow-[0_0_0_1px_var(--linha)] hover:bg-verde-claro"
          >
            <X aria-hidden className="size-4" />
            {n ? "Limpar" : "Sair"}
          </button>
        </div>
      ) : null}
    </div>
  );
}
