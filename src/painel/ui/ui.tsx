import Link from "next/link";
import type { ReactNode } from "react";
import Icon, { type IconName } from "@/painel/ui/Icon";
import { LABEL } from "@/painel/ui/PageHeader";

// Pieces the studio's screens share (v3, 17/11/2026): a titled block, a "see all" link, list rows, an empty
// state, the large-number tiles and a thin meter. Gray surfaces on white, soft corners, no lines.

export function Block({ title, action, children, className = "" }: { title: ReactNode; action?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={className}>
      <header className="flex min-h-9 items-center justify-between gap-3 pb-2">
        <h2 className={LABEL}>{title}</h2>
        {action}
      </header>
      {children}
    </section>
  );
}

export function More({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link href={href} className="inline-flex items-center gap-1 text-[12.5px] text-[var(--ink-soft)] transition-colors hover:text-[var(--foreground)]">
      {children} <Icon name="arrow_forward" className="size-4" />
    </Link>
  );
}

/** A row of a grouped list (inside `grouped flex flex-col gap-px`, where --panel turns white). */
export const ROW = "relative flex w-full items-center gap-3 bg-[var(--panel)] px-3.5 py-2.5 text-left transition-colors hover:bg-[var(--hover)]";

/** The small gray line under a row's title. */
export const SUB = "mt-0.5 block truncate text-[11.5px] font-medium text-[var(--ink-faint)]";

export function Empty({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <p className={`rounded-[14px] border border-dashed border-[var(--line)] px-4 py-5 text-[14px] text-[var(--ink-soft)] ${className}`}>{children}</p>;
}

type TileProps = {
  label: string;
  value: ReactNode;
  note?: ReactNode;
  icon?: IconName;
  // Late money, a follow-up due: the value in red.
  alert?: boolean;
  href?: string;
  children?: ReactNode;
  className?: string;
};

/** A headline number on a rounded tile: label, value large, a note under it (and a meter, say). */
export function Tile({ label, value, note, icon, alert, href, children, className = "" }: TileProps) {
  const body = (
    <>
      <span className="flex items-center gap-1.5 text-[12px] font-medium text-[var(--ink-soft)]">
        {icon ? <Icon name={icon} className="size-[17px] text-[var(--ink-faint)]" /> : null}
        {label}
      </span>
      <span className={`mt-4 block serif text-[38px] leading-none tabular-nums sm:text-[42px] ${alert ? "text-[var(--late)]" : ""}`}>
        {value}
      </span>
      {note ? <span className="mt-2 block text-[12px] text-[var(--ink-faint)]">{note}</span> : null}
      {children}
    </>
  );
  const shape = `flex min-w-0 flex-col items-start rounded-[18px] card p-4 text-left sm:p-5 ${className}`;
  return href ? (
    <Link href={href} className={`${shape} transition-colors hover:bg-[var(--hover)]`}>
      {body}
    </Link>
  ) : (
    <div className={shape}>{body}</div>
  );
}

/** A thin rounded meter: how much of something is done. Past the end, it stays full. */
export function Meter({ value, max, tone = "ink", className = "" }: { value: number; max: number; tone?: "ink" | "done" | "late"; className?: string }) {
  const share = max > 0 ? Math.min(1, value / max) : 0;
  const color = tone === "done" ? "var(--s-done)" : tone === "late" ? "var(--late)" : "var(--foreground)";
  return (
    <span aria-hidden="true" className={`block h-1.5 w-full overflow-hidden rounded-full bg-[var(--pill-hover)] ${className}`}>
      <span className="block h-full rounded-full transition-[width] duration-500" style={{ width: `${share * 100}%`, backgroundColor: color }} />
    </span>
  );
}

/** "1 lead" / "3 leads": a count with its noun. */
export const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
