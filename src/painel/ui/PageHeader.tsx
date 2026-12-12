import type { ReactNode } from "react";
import { PlaceTabs, PlaceTitleIcon } from "@/painel/ui/PlaceTabs";

/**
 * The top of every studio screen (v4, 09/12/2026): the place's two-layer icon, the title in Barlow Condensed
 * (with an optional count in mono, in gray), a line of context under it, the screen's actions on the right,
 * and the place's sections as tabs underneath.
 */
export default function PageHeader({
  title,
  count,
  subtitle,
  actions,
  before,
  tabs = true,
}: {
  title: ReactNode;
  count?: ReactNode;
  subtitle?: ReactNode;
  actions?: ReactNode;
  // Above the title: a way back, say.
  before?: ReactNode;
  // The place's tabs under the title (off where a screen shows them itself).
  tabs?: boolean;
}) {
  return (
    <header className="pb-7 pt-6 lg:pt-2">
      {before}
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-4">
        <div className="flex min-w-0 items-center gap-4">
          <PlaceTitleIcon />
          <div className="min-w-0">
            <h1 className="serif flex items-start gap-3 text-[40px] leading-[1] sm:text-[52px]">
              <span className="min-w-0">{title}</span>
              {count !== undefined ? <span className="mt-1 font-sans text-[13px] tabular-nums tracking-normal text-[var(--ink-faint)] sm:mt-2">{count}</span> : null}
            </h1>
            {subtitle ? <p className="mt-2 text-[14.5px] text-[var(--ink-soft)]">{subtitle}</p> : null}
          </div>
        </div>
        {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
      </div>
      {tabs ? <PlaceTabs className="mt-6" /> : null}
    </header>
  );
}

/** The studio's buttons (v4): 10 px corners; the ink for the screen's main action, a white outlined one for the rest. */
export const BUTTON =
  "inline-flex h-9 items-center gap-1.5 rounded-[10px] px-3.5 text-[13.5px] font-medium transition-colors disabled:opacity-50";
export const PRIMARY = `${BUTTON} bg-[var(--foreground)] text-[var(--background)] hover:opacity-85`;
export const SECONDARY = `${BUTTON} border border-[var(--line)] bg-[var(--raised)] text-[var(--foreground)] hover:bg-[var(--hover)]`;
export const GHOST = `${BUTTON} text-[var(--ink-soft)] hover:bg-[var(--pill)] hover:text-[var(--foreground)]`;

/** A square-ish icon button (close, more). */
export const ICON_BUTTON =
  "inline-flex size-8 flex-none items-center justify-center rounded-[9px] text-[var(--ink-soft)] transition-colors hover:bg-[var(--pill)] hover:text-[var(--foreground)]";

/** The small label over a block: "Agenda", "Tarefas · 2". */
export const LABEL = "text-[12px] font-medium leading-none text-[var(--ink-soft)]";

// A small underlined action beside a property's value ("Escrever", "Conversar", "Abrir a pasta do cliente").
export const SIDE_LINK = "flex-none text-[11.5px] font-medium text-[var(--ink-soft)] underline underline-offset-2 hover:text-[var(--foreground)]";

/** A filter or toggle chip; `on` fills it with the ink. */
export const chip = (on = false) =>
  `inline-flex h-8 items-center gap-1.5 rounded-[9px] border px-3 text-[12.5px] transition-colors ${
    on
      ? "border-transparent bg-[var(--foreground)] text-[var(--background)]"
      : "border-[var(--line)] bg-[var(--raised)] text-[var(--foreground)] hover:bg-[var(--hover)]"
  }`;

/** A keyboard key, on a small rounded key. */
export function Kbd({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <kbd className={`inline-flex h-[18px] min-w-[18px] items-center justify-center rounded-[5px] bg-[var(--pill)] px-1 text-[11px] font-medium leading-none text-[var(--ink-soft)] ${className}`}>
      {children}
    </kbd>
  );
}

/** O campo de busca das listas (com o ícone de lupa à esquerda, num label relative). */
export const BUSCA = "h-8 w-full rounded-[9px] border border-[var(--line)] bg-[var(--raised)] pl-8 pr-3 text-[13px] outline-none focus:border-[var(--foreground)]";
