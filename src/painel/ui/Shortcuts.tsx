"use client";

import { useEffect, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import Icon from "@/painel/ui/Icon";
import { ICON_BUTTON, Kbd, LABEL } from "@/painel/ui/PageHeader";

// The list of keyboard shortcuts (v2, 17/10/2026), opened with "?" or from the search.

const GROUPS: { label: string; keys: [string[], string][] }[] = [
  {
    label: "Em qualquer tela",
    keys: [
      [["⌘", "K"], "Buscar e agir"],
      [["N"], "Ação do lugar (novo pedido, novo produto, lançar)"],
      [["G", "H"], "Hoje"],
      [["G", "L"], "Loja: Produtos"],
      [["G", "T"], "Loja: Categorias"],
      [["G", "M"], "Loja: Madeiras"],
      [["G", "D"], "Loja: Depoimentos"],
      [["G", "O"], "Loja: Configurações"],
      [["G", "P"], "Pedidos: Quadro"],
      [["G", "S"], "Pedidos: Lista"],
      [["G", "C"], "Clientes"],
      [["G", "F"], "Caixa"],
      [["⌘", "\\"], "Recolher a barra lateral"],
      [["?"], "Esta lista"],
    ],
  },
  {
    label: "Num pedido ou registro aberto",
    keys: [[["esc"], "Fechar"]],
  },
];

export default function Shortcuts({ onClose }: { onClose: () => void }) {
  const mounted = useSyncExternalStore(
    () => () => {},
    () => true,
    () => false,
  );
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  if (!mounted) return null;
  return createPortal(
    <div className="fixed inset-0 z-[70] flex items-start justify-center px-3 pt-[max(10vh,env(safe-area-inset-top))]">
      <div aria-hidden="true" onClick={onClose} className="peek-backdrop absolute inset-0 bg-[var(--overlay)]" />
      <div role="dialog" aria-modal="true" aria-label="Atalhos de teclado" className="peek relative max-h-[80vh] w-full max-w-[720px] overflow-y-auto rounded-[22px] bg-[var(--raised)] p-6 shadow-[0_24px_80px_rgba(0,0,0,0.22)] ring-1 ring-black/5 sm:p-8">
        <div className="flex items-start justify-between">
          <h2 className="serif text-[34px] leading-none">Atalhos</h2>
          <button type="button" onClick={onClose} aria-label="Fechar" className={ICON_BUTTON}>
            <Icon name="close" className="size-5" />
          </button>
        </div>
        <div className="mt-8 grid gap-x-10 gap-y-8 sm:grid-cols-2">
          {GROUPS.map((group) => (
            <section key={group.label}>
              <h3 className={LABEL}>{group.label}</h3>
              <dl className="mt-3 flex flex-col gap-1.5">
                {group.keys.map(([keys, label]) => (
                  <div key={label} className="flex items-center justify-between gap-4 text-[13.5px]">
                    <dt className="text-[var(--ink-soft)]">{label}</dt>
                    <dd className="flex flex-none gap-1">
                      {keys.map((key) => (
                        <Kbd key={key}>{key}</Kbd>
                      ))}
                    </dd>
                  </div>
                ))}
              </dl>
            </section>
          ))}
        </div>
      </div>
    </div>,
    document.body,
  );
}
