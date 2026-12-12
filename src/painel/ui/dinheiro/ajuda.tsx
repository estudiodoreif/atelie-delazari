"use client";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";

/**
 * Botão "?" ao lado de um título: abre uma explicação curta num balão por cima da página, sem empurrar nada.
 * (Até 30/11/2026 a explicação abria no meio do conteúdo e, dentro de uma linha estreita, espremia o texto ao lado.)
 * Fecha com Esc, com outro toque no "?" ou tocando fora. `lado` diz para que lado o balão cresce: "fim" quando o
 * "?" fica no canto direito. Funciona por teclado e avisa o leitor de tela se está aberto (aria-expanded).
 */
export function Ajuda({
  titulo,
  rotulo,
  children,
  className = "",
  lado = "inicio",
}: {
  titulo: ReactNode;
  rotulo: string;
  children: ReactNode;
  className?: string;
  lado?: "inicio" | "fim";
}) {
  const [aberta, setAberta] = useState(false);
  const [posicao, setPosicao] = useState<{ left: number; top: number; width: number } | null>(null);
  const id = useId();
  const caixa = useRef<HTMLDivElement>(null);
  const botao = useRef<HTMLButtonElement>(null);
  const balao = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!aberta) return;
    const fora = (e: PointerEvent) => {
      const alvo = e.target as Node;
      if (!caixa.current?.contains(alvo) && !balao.current?.contains(alvo)) setAberta(false);
    };
    const tecla = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setAberta(false);
      botao.current?.focus();
    };
    // Preso à tela e medido a partir do "?", sem passar das margens; ao rolar, acompanha o "?".
    const medir = () => {
      const r = botao.current?.getBoundingClientRect();
      if (!r) return;
      const margem = 16;
      const width = Math.min(320, window.innerWidth - margem * 2);
      const desejado = lado === "fim" ? r.right - width : r.left;
      setPosicao({ left: Math.min(Math.max(margem, desejado), window.innerWidth - width - margem), top: r.bottom + 8, width });
    };
    medir();
    document.addEventListener("pointerdown", fora);
    document.addEventListener("keydown", tecla);
    window.addEventListener("resize", medir);
    window.addEventListener("scroll", medir, true);
    return () => {
      document.removeEventListener("pointerdown", fora);
      document.removeEventListener("keydown", tecla);
      window.removeEventListener("resize", medir);
      window.removeEventListener("scroll", medir, true);
    };
  }, [aberta, lado]);

  return (
    <div ref={caixa} className={`relative ${className}`}>
      <div className="flex min-w-0 items-center gap-2">
        {titulo}
        <button
          ref={botao}
          type="button"
          onClick={() => setAberta(!aberta)}
          aria-expanded={aberta}
          aria-controls={id}
          aria-label={rotulo}
          className={`grid size-7 shrink-0 place-items-center rounded-full border text-sm font-semibold transition-colors ${aberta ? "border-current bg-current/15" : "border-current/50 hover:border-current"}`}
        >
          ?
        </button>
      </div>
      {/* No corpo da página: dentro de um bloco animado, um "fixed" fica preso e cortado por ele. Cores do studio, não
          as do bloco: dentro do bloco escuro os tokens do Finanças vêm invertidos. */}
      {aberta && posicao
        ? createPortal(
            <div
              ref={balao}
              id={id}
              role="note"
              style={posicao}
              className="dinheiro fixed z-50 rounded-[1.25rem] bg-[var(--raised)] p-4 text-left text-sm leading-relaxed font-normal text-[var(--foreground)] shadow-flutuante ring-1 ring-[var(--line)] [--cinza:var(--ink-soft)] [--grafite:var(--foreground)] [--tinta:var(--foreground)]"
            >
              {children}
            </div>,
            document.body,
          )
        : null}
    </div>
  );
}
