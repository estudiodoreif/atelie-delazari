"use client";

import { useState, type ReactNode } from "react";
import Icon, { type IconName } from "@/painel/ui/Icon";
import { statusColor } from "@/painel/ui/StatusDot";
import { atrasado, hoje as today, somarDias as addDays } from "@/painel/formato";
import type { Opcao } from "@/painel/types";

// The rows under a peek's title, as in Notion: an icon and a label on the left, the value on the right,
// edited in place. Native controls underneath (selects, dates), so they work the same on a phone. v2
// (17/10/2026): small labels, thin icons, a rounded hover (v3, 17/11/2026).

export function Properties({ children, compact }: { children: ReactNode; compact?: boolean }) {
  return (
    <dl className={`mt-5 grid items-start gap-x-3 gap-y-0.5 ${compact ? "grid-cols-[minmax(0,118px)_1fr]" : "grid-cols-[minmax(0,128px)_1fr] sm:grid-cols-[150px_1fr]"}`}>
      {children}
    </dl>
  );
}

export function Row({ icon, label, children }: { icon: IconName; label: string; children: ReactNode }) {
  return (
    <>
      <dt className="flex h-9 items-center gap-2.5 text-[var(--ink-faint)]">
        <Icon name={icon} className="size-[18px]" />
        <span className="truncate text-[12px] font-medium">{label}</span>
      </dt>
      <dd className="flex min-h-9 min-w-0 flex-wrap items-center gap-1.5">{children}</dd>
    </>
  );
}

// A control that reads as plain text until hovered, like a Notion property.
const FIELD = "h-8 min-w-0 rounded-[8px] bg-transparent px-2 -mx-2 outline-none transition-colors hover:bg-[var(--hover)] focus:bg-[var(--hover)]";

type Option = { value: string; label: string };

export function SelectField({
  value,
  options,
  onChange,
  empty = "Vazio",
  label,
  dot,
}: {
  value: string | null;
  options: readonly Option[];
  onChange: (value: string | null) => void;
  empty?: string | false;
  label: string;
  // Status selects show their color beside the value.
  dot?: boolean;
}) {
  return (
    <span className="relative flex items-center">
      {dot && value ? <span aria-hidden="true" style={{ backgroundColor: statusColor(value) }} className="pointer-events-none absolute left-0 size-2 rounded-full" /> : null}
      <select
        aria-label={label}
        value={value ?? ""}
        onChange={(e) => onChange(e.target.value || null)}
        className={`${FIELD} cursor-pointer appearance-none ${dot && value ? "pl-6" : ""} ${value ? "" : "text-[var(--ink-faint)]"}`}
      >
        {empty !== false ? <option value="">{empty}</option> : null}
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </span>
  );
}

/** Escolher um registro de uma lista (cliente, produto, madeira). */
export function OptionField({
  value,
  options,
  onChange,
  label,
  empty = "Vazio",
}: {
  value: number | null;
  options: Opcao[];
  onChange: (id: number | null) => void;
  label: string;
  empty?: string;
}) {
  return (
    <select
      aria-label={label}
      value={value ?? ""}
      onChange={(e) => onChange(e.target.value ? Number(e.target.value) : null)}
      className={`${FIELD} cursor-pointer appearance-none ${value ? "" : "text-[var(--ink-faint)]"}`}
    >
      <option value="">{empty}</option>
      {options.map((o) => (
        <option key={o.id} value={o.id}>
          {o.nome}
        </option>
      ))}
    </select>
  );
}

const QUICK =
  "h-7 rounded-[8px] bg-[var(--pill)] px-2.5 text-[12px] text-[var(--ink-soft)] transition-colors hover:bg-[var(--foreground)] hover:text-[var(--background)]";

/** The next given weekday (1 = Monday … 5 = Friday), never today. */
const nextWeekday = (weekday: number) => {
  const day = today();
  const now = new Date(`${day}T12:00:00Z`).getUTCDay();
  return addDays(day, ((weekday - now + 7) % 7) || 7);
};

export function DateField({
  value,
  onChange,
  label,
  late: lateProp,
  quick,
}: {
  value: string | null;
  onChange: (day: string | null) => void;
  label: string;
  // Com um prazo em aberto, a data vencida aparece em vermelho.
  late?: boolean;
  // Shortcuts beside an empty date: today, tomorrow, a week from now.
  quick?: boolean;
}) {
  const late = Boolean(lateProp && atrasado(value));
  return (
    <>
      <input
        type="date"
        aria-label={label}
        value={value ?? ""}
        onChange={(e) => onChange(e.target.value || null)}
        className={`${FIELD} ${value ? "" : "text-[var(--ink-faint)]"} ${late ? "text-[var(--late)]" : ""}`}
      />
      {late ? <span className="text-[12px] font-medium text-[var(--late)]">Atrasado</span> : null}
      {quick && !value ? (
        <span className="flex flex-wrap gap-1">
          <button type="button" className={QUICK} onClick={() => onChange(today())}>
            Hoje
          </button>
          <button type="button" className={QUICK} onClick={() => onChange(addDays(today(), 1))}>
            Amanhã
          </button>
          <button type="button" className={QUICK} onClick={() => onChange(nextWeekday(5))}>
            Sexta
          </button>
          <button type="button" className={QUICK} onClick={() => onChange(addDays(today(), 7))}>
            Em 1 semana
          </button>
        </span>
      ) : null}
    </>
  );
}

/** Text saved when the field is left (not on every key). */
export function TextField({
  value,
  onChange,
  label,
  placeholder = "Vazio",
  type = "text",
}: {
  value: string;
  onChange: (value: string) => void;
  label: string;
  placeholder?: string;
  type?: "text" | "email" | "tel";
}) {
  const [draft, setDraft] = useState(value);
  const [last, setLast] = useState(value);
  if (value !== last) {
    setLast(value);
    setDraft(value);
  }
  return (
    <input
      type={type}
      aria-label={label}
      value={draft}
      placeholder={placeholder}
      onChange={(e) => setDraft(e.target.value)}
      onBlur={() => draft !== value && onChange(draft)}
      onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
      className={`${FIELD} w-full placeholder:text-[var(--ink-faint)]`}
    />
  );
}

/** Reais na tela, centavos no banco; salvo ao sair do campo. */
export function MoneyField({ value, onChange, label }: { value: number | null; onChange: (value: number | null) => void; label: string }) {
  const show = (n: number | null) => (n == null ? "" : (n / 100).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }));
  const [draft, setDraft] = useState(show(value));
  const [last, setLast] = useState(value);
  if (value !== last) {
    setLast(value);
    setDraft(show(value));
  }
  const commit = () => {
    const clean = draft.replace(/[^\d,.-]/g, "");
    const normal = clean.includes(",") ? clean.replace(/\./g, "").replace(",", ".") : clean;
    const next = normal ? Math.round(Number(normal) * 100) : null;
    if (next !== null && !Number.isFinite(next)) return setDraft(show(value));
    if (next !== value) onChange(next);
    setDraft(show(next));
  };
  return (
    <span className="flex items-center">
      <span className={draft ? "" : "text-[var(--ink-faint)]"}>R$</span>
      <input
        inputMode="decimal"
        aria-label={label}
        value={draft}
        placeholder="0,00"
        onChange={(e) => setDraft(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
        className={`${FIELD} ml-0 w-32 placeholder:text-[var(--ink-faint)]`}
      />
    </span>
  );
}
