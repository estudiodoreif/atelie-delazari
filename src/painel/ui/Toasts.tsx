"use client";

import { createContext, useCallback, useContext, useRef, useState, type ReactNode } from "react";
import Icon from "@/painel/ui/Icon";

// Short notes at the bottom of the screen after an action: "Cliente desativado · Desfazer", or a save
// that didn't go through. v3 (17/11/2026): a pill, in the ink color (light on the dark theme, dark on the
// light one); they leave on their own, a little later when they offer an undo, and wait
// while the pointer is over them. Above the phone's tab bar.

type Toast = { id: number; text: string; tone?: "error"; action?: { label: string; run: () => void } };
type Push = (toast: Omit<Toast, "id">) => void;

const ToastContext = createContext<Push>(() => {});

export const useToast = () => useContext(ToastContext);

const STAY_MS = 4500;
const STAY_WITH_ACTION_MS = 8000;

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const next = useRef(0);
  const timers = useRef(new Map<number, { timer: ReturnType<typeof setTimeout>; ms: number }>());

  const dismiss = useCallback((id: number) => {
    const entry = timers.current.get(id);
    if (entry) clearTimeout(entry.timer);
    timers.current.delete(id);
    setToasts((list) => list.filter((toast) => toast.id !== id));
  }, []);

  const schedule = useCallback((id: number, ms: number) => timers.current.set(id, { timer: setTimeout(() => dismiss(id), ms), ms }), [dismiss]);

  const push = useCallback<Push>(
    (toast) => {
      next.current += 1;
      const id = next.current;
      // Three at most: the oldest goes (its timer finds nothing left to remove).
      // Erro de servidor sem mensagem (produção: "Minified React error #441"): troca por uma frase legível.
      const text = /Minified React error|Server Components render/i.test(toast.text) ? "Não deu para concluir. Tente de novo; se continuar, avise o estúdio." : toast.text;
      setToasts((list) => [...list.slice(-2), { ...toast, text, id }]);
      schedule(id, toast.action ? STAY_WITH_ACTION_MS : STAY_MS);
    },
    [schedule],
  );

  const pause = () => timers.current.forEach(({ timer }) => clearTimeout(timer));
  const resume = () => timers.current.forEach(({ ms }, id) => schedule(id, Math.min(ms, 3000)));

  return (
    <ToastContext.Provider value={push}>
      {children}
      <div
        aria-live="polite"
        onMouseEnter={pause}
        onMouseLeave={resume}
        className="pointer-events-none fixed inset-x-0 bottom-[var(--acima-da-barra)] lg:bottom-[calc(env(safe-area-inset-bottom)+20px)] z-[90] flex flex-col items-center gap-2 px-4"
      >
        {toasts.map((toast) => (
          <div
            key={toast.id}
            role={toast.tone === "error" ? "alert" : "status"}
            className="toast pointer-events-auto flex max-w-[calc(100vw-32px)] items-center gap-3 rounded-full bg-[var(--foreground)] py-2 pl-4 pr-2 shadow-[0_8px_30px_rgba(0,0,0,0.18)] text-[13px] text-[var(--background)]"
          >
            {toast.tone === "error" ? <Icon name="error" className="size-[18px] text-[var(--late)]" /> : null}
            <span className="min-w-0 truncate">{toast.text}</span>
            {toast.action ? (
              <button
                type="button"
                onClick={() => {
                  toast.action?.run();
                  dismiss(toast.id);
                }}
                className="flex-none text-[12px] font-medium underline underline-offset-[3px] opacity-80 hover:opacity-100"
              >
                {toast.action.label}
              </button>
            ) : null}
            <button
              type="button"
              aria-label="Fechar aviso"
              onClick={() => dismiss(toast.id)}
              className="flex size-7 flex-none items-center justify-center rounded-full opacity-60 hover:opacity-100"
            >
              <Icon name="close" className="size-[18px]" />
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}
