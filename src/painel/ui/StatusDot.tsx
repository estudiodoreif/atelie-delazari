import Icon from "@/painel/ui/Icon";
import { ETAPAS_PEDIDO, SITUACOES, rotulo as labelOf } from "@/painel/opcoes";

// The lists a status pill or select can show.
const KINDS = { pedido: ETAPAS_PEDIDO, situacao: SITUACOES } as const;
type Kind = keyof typeof KINDS;

// The studio's only colors: one per status, in the hues of the Notion board it replaces (so a column is
// recognized at a glance). v2 (17/10/2026): CSS variables (studio.css), one set per theme — bright on black,
// the original set on white — each checked for contrast on the cards. Never color alone: every dot sits
// beside its status's name.
const STATUS_VAR: Record<string, string> = {
  // Etapas do pedido, do contato à entrega.
  novo: "var(--s-backlog)",
  orcamento: "var(--s-ready)",
  confirmado: "var(--s-validation)",
  producao: "var(--s-creating)",
  acabamento: "var(--s-implementation)",
  pronto: "var(--s-changes)",
  entregue: "var(--s-done)",
  cancelado: "var(--s-backlog)",
  // Situação da peça na loja.
  pronta: "var(--s-done)",
  encomenda: "var(--s-creating)",
  esgotado: "var(--late)",
  // Caixa.
  pago: "var(--s-done)",
  aberto: "var(--s-ready)",
  atrasado: "var(--late)",
};

/** A status's color, as a CSS value. */
export const statusColor = (status: string) => STATUS_VAR[status] ?? "var(--s-backlog)";

export function StatusDot({ status, className = "" }: { status: string; className?: string }) {
  return (
    <span
      aria-hidden="true"
      style={{ backgroundColor: statusColor(status) }}
      className={`inline-block size-2 flex-none rounded-full ${className}`}
    />
  );
}

const PILL = "inline-flex h-7 items-center gap-1.5 rounded-[8px] bg-[var(--pill)] px-2.5 text-[12px] leading-none";

/** A status as a gray pill with its dot, for lists. */
export function StatusPill({ status, kind = "pedido" }: { status: string; kind?: Kind }) {
  return (
    <span className={PILL}>
      <StatusDot status={status} />
      {labelOf(KINDS[kind], status)}
    </span>
  );
}

/**
 * The same pill, but a native select underneath: a list row's status changes in place, with the system's
 * own menu (and its keyboard and screen-reader support), on a phone too.
 */
export function StatusSelect({
  value,
  kind,
  onChange,
  label = "Status",
}: {
  value: string;
  kind: Kind;
  onChange: (value: string) => void;
  label?: string;
}) {
  const options = KINDS[kind];
  return (
    <span
      className={`${PILL} relative pr-1.5 transition-colors focus-within:outline focus-within:outline-[1.5px] focus-within:outline-offset-2 focus-within:outline-[var(--foreground)] hover:bg-[var(--pill-hover)]`}
    >
      <StatusDot status={value} />
      {labelOf(options, value)}
      <Icon name="keyboard_arrow_down" className="size-4 text-[var(--ink-faint)]" />
      <select
        aria-label={label}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="absolute inset-0 cursor-pointer appearance-none opacity-0"
      >
        {options.map((option: { value: string; label: string }) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </span>
  );
}

/** An on/off switch with its state spelled out beside it ("Ativo" / "Inativo"). */
export function Switch({
  checked,
  onChange,
  label,
  on = "Ativo",
  off = "Inativo",
}: {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label: string;
  on?: string;
  off?: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className="inline-flex h-8 items-center gap-2 rounded-full pl-1 pr-1.5 text-[12px] text-[var(--ink-soft)]"
    >
      <span
        className={`relative h-[18px] w-[30px] flex-none rounded-full transition-colors duration-200 ${
          checked ? "bg-[var(--foreground)]" : "bg-[var(--pill-hover)]"
        }`}
      >
        <span
          className={`absolute left-0 top-[2px] size-[14px] rounded-full bg-[var(--background)] transition-transform duration-200 ${
            checked ? "translate-x-[14px]" : "translate-x-[2px]"
          }`}
        />
      </span>
      <span className="w-[46px] text-left">{checked ? on : off}</span>
    </button>
  );
}
