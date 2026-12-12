"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { createPortal } from "react-dom";

import Icon from "@/painel/ui/Icon";
import { ICON_BUTTON, LABEL } from "@/painel/ui/PageHeader";

// A record opened over the screen: its title, its properties in rows and a notepad under them. v2
// (17/10/2026): a panel on the right on a computer (the board stays in view beside it, as in Linear),
// full screen on phones; square, a step of surface above the ground, no shadow and no lines.

type PeekProps = {
  label: string;
  onClose: () => void;
  children: ReactNode;
  // Bottom of the panel: delete and other quiet actions.
  footer?: ReactNode;
  // Beside the close button: copy the link, duplicate, step to the next record.
  actions?: ReactNode;
};

export default function Peek({ label, onClose, children, footer, actions }: PeekProps) {
  const sheet = useRef<HTMLDivElement>(null);
  // Drawn into <body>, so only in the browser (a task opened from a link also renders on the server).
  const mounted = useSyncExternalStore(
    () => () => {},
    () => true,
    () => false,
  );
  const close = useRef(onClose);
  useEffect(() => {
    close.current = onClose;
  }, [onClose]);

  // Once per opening: the page behind stops scrolling, Escape closes, and focus goes back where it was.
  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      // The "/" menu and other editors handle Escape first (and mark it handled).
      if (e.key === "Escape" && !e.defaultPrevented) close.current();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = overflow;
      previous?.focus?.();
    };
  }, []);

  if (!mounted) return null;
  return createPortal(
    <div className="fixed inset-0 z-50 flex justify-end">
      <div aria-hidden="true" onClick={onClose} className="peek-backdrop absolute inset-0 bg-[var(--overlay)] lg:bg-[color-mix(in_srgb,var(--overlay)_60%,transparent)]" />
      <div
        ref={sheet}
        role="dialog"
        aria-modal="true"
        aria-label={label}
        className="panel relative flex h-full w-full flex-col overflow-y-auto bg-[var(--raised)] text-[var(--foreground)] sm:m-2 sm:h-[calc(100%-1rem)] sm:max-w-[680px] sm:rounded-[22px] sm:shadow-[0_24px_80px_rgba(0,0,0,0.22)] sm:ring-1 sm:ring-black/5"
      >
        <div className="sticky top-0 z-10 flex items-center gap-1 bg-[var(--raised)] px-4 pb-2 pt-[max(0.75rem,env(safe-area-inset-top))] sm:px-6 sm:pt-4">
          <span className={`mr-auto ${LABEL}`}>{label}</span>
          {actions}
          <button type="button" onClick={onClose} aria-label="Fechar" title="Fechar (esc)" className={ICON_BUTTON}>
            <Icon name="close" className="size-5" />
          </button>
        </div>
        <div className="flex-1 px-5 pb-10 pt-4 sm:px-10">{children}</div>
        {footer ? <div className="sticky bottom-0 bg-[var(--raised)] px-5 pb-[max(1rem,env(safe-area-inset-bottom))] pt-3 sm:px-10">{footer}</div> : null}
      </div>
    </div>,
    document.body,
  );
}

/** The title at the top of a peek: a big field that grows with the text. Enter moves on to the notes. */
export function PeekTitle({
  value,
  onChange,
  onEnter,
  placeholder = "Sem título",
  autoFocus,
}: {
  value: string;
  onChange: (value: string) => void;
  onEnter?: () => void;
  placeholder?: string;
  autoFocus?: boolean;
}) {
  const field = useRef<HTMLTextAreaElement>(null);
  const fit = useCallback(() => {
    const el = field.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${el.scrollHeight}px`;
  }, []);
  useEffect(fit, [value, fit]);
  // Again once the font is in and whenever the width changes (the lines rewrap).
  useEffect(() => {
    const el = field.current;
    if (!el) return;
    document.fonts?.ready.then(fit);
    const observer = new ResizeObserver(fit);
    observer.observe(el);
    return () => observer.disconnect();
  }, [fit]);
  useEffect(() => {
    if (autoFocus) field.current?.select();
  }, [autoFocus]);
  return (
    <textarea
      ref={field}
      rows={1}
      value={value}
      placeholder={placeholder}
      onChange={(e) => onChange(e.target.value.replace(/\n/g, " "))}
      onKeyDown={(e) => {
        if (e.key === "Enter") {
          e.preventDefault();
          onEnter?.();
        }
      }}
      className="block w-full resize-none overflow-hidden bg-transparent serif text-[34px] leading-[1.1] outline-none placeholder:text-[var(--placeholder)] focus-visible:outline-none sm:text-[42px]"
    />
  );
}

/** What the server stores for a record saved without a title reads as an empty field, ready to be typed in. */
export const untitled = (title: string) => (title === "Sem título" ? "" : title);

/** A quiet two-step delete: the first click asks, the second deletes (or one click, with nothing to lose). */
export function DeleteButton({ label, onDelete, confirm = true }: { label: string; onDelete: () => void; confirm?: boolean }) {
  const [asking, setAsking] = useState(false);
  if (!asking) {
    return (
      <button
        type="button"
        onClick={() => (confirm ? setAsking(true) : onDelete())}
        className="inline-flex items-center gap-1.5 text-[13px] text-[var(--ink-faint)] hover:text-[var(--late)]"
      >
        <Icon name="delete" className="size-[18px]" />
        {label}
      </button>
    );
  }
  return (
    <span className="flex items-center gap-3 text-[13px]">
      <span className="text-[var(--ink-soft)]">Excluir de vez?</span>
      <button type="button" onClick={onDelete} className="text-[var(--late)] underline underline-offset-[3px]">
        Sim, excluir
      </button>
      <button type="button" onClick={() => setAsking(false)} className="text-[var(--ink-soft)]">
        Cancelar
      </button>
    </span>
  );
}
