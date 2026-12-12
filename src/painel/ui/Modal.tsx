"use client";

import { useEffect, useRef, type ReactNode } from "react";

/**
 * A janela do painel (12/12/2026): um <dialog> de verdade (showModal), então o foco fica preso dentro, Esc fecha e
 * o leitor de tela anuncia o título. Serve à confirmação de apagar e ao onboarding. No celular, sobe de baixo.
 */
export function Modal({
  aberto,
  aoFechar,
  titulo,
  children,
  largura = "max-w-[440px]",
  fecharFora = true,
  rotulo,
}: {
  aberto: boolean;
  aoFechar: () => void;
  titulo?: ReactNode;
  children: ReactNode;
  largura?: string;
  /** Tocar fora fecha (no onboarding, não: só os botões). */
  fecharFora?: boolean;
  /** Nome para o leitor de tela quando não há título visível. */
  rotulo?: string;
}) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (aberto && !d.open) d.showModal();
    if (!aberto && d.open) d.close();
  }, [aberto]);

  return (
    <dialog
      ref={ref}
      aria-label={rotulo}
      onCancel={(e) => {
        e.preventDefault();
        aoFechar();
      }}
      onClick={(e) => {
        if (fecharFora && e.target === ref.current) aoFechar();
      }}
      className={`modal-painel m-0 mt-auto max-h-[92dvh] w-full overflow-y-auto ${largura} rounded-t-[18px] border border-[var(--line)] bg-[var(--raised)] p-0 text-[var(--foreground)] shadow-[0_24px_64px_rgba(0,0,0,0.22)] backdrop:bg-black/35 sm:m-auto sm:rounded-[18px]`}
    >
      {aberto ? (
        <div className="p-5 sm:p-6">
          {titulo ? <h2 className="serif mb-2 text-[26px] leading-tight">{titulo}</h2> : null}
          {children}
        </div>
      ) : null}
    </dialog>
  );
}

const BOTAO = "inline-flex h-9 items-center justify-center gap-1.5 rounded-[10px] px-4 text-[13.5px] font-medium transition-colors disabled:opacity-50";
export const BOTAO_CHEIO = `${BOTAO} bg-[var(--foreground)] text-[var(--background)] hover:opacity-90`;
export const BOTAO_PERIGO = `${BOTAO} bg-[var(--late)] text-white hover:opacity-90`;
export const BOTAO_VAZIO = `${BOTAO} text-[var(--ink-soft)] hover:bg-[var(--hover)] hover:text-[var(--foreground)]`;

/** Pergunta antes de algo que não tem volta. O botão de confirmar diz o que faz ("Apagar"), nunca "OK". */
export function Confirmar({
  aberto,
  titulo,
  texto,
  confirmar,
  perigo = true,
  ocupado = false,
  aoConfirmar,
  aoCancelar,
}: {
  aberto: boolean;
  titulo: ReactNode;
  texto: ReactNode;
  confirmar: string;
  perigo?: boolean;
  ocupado?: boolean;
  aoConfirmar: () => void;
  aoCancelar: () => void;
}) {
  return (
    <Modal aberto={aberto} aoFechar={aoCancelar} titulo={titulo}>
      <div className="text-[14px] leading-relaxed text-[var(--ink-soft)]">{texto}</div>
      <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <button type="button" onClick={aoCancelar} className={BOTAO_VAZIO} autoFocus>
          Cancelar
        </button>
        <button type="button" onClick={aoConfirmar} disabled={ocupado} className={perigo ? BOTAO_PERIGO : BOTAO_CHEIO}>
          {ocupado ? "Um instante…" : confirmar}
        </button>
      </div>
    </Modal>
  );
}
