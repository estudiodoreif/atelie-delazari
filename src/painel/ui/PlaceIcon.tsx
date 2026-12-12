import type { PlaceIconName } from "@/painel/painel.config";

// The places' icons (v4, 09/12/2026, from the prototype's icon reference): two layers, a solid shape behind
// (a gradient of the ink) and frosted glass in front (a light gradient with a bright edge). The gradients
// live once in the Shell (<PlaceIconDefs />) and follow the theme through --ico-* in studio.css; only the
// sidebar, the phone's tabs and the pages' titles use them. Everything else keeps the thin line icons.

const SOLID = "url(#ico-solid)";
const GLASS = "url(#ico-glass)";
const EDGE = { stroke: "var(--ico-edge)", strokeWidth: 0.6 } as const;

const SHAPES: Record<PlaceIconName, React.ReactNode> = {
  hoje: (
    <>
      <path d="M12 3 3.2 10.2V20a1.6 1.6 0 0 0 1.6 1.6h14.4a1.6 1.6 0 0 0 1.6-1.6v-9.8L12 3Z" fill={SOLID} />
      <rect x="9.2" y="12.6" width="5.6" height="9" rx="2.8" fill={GLASS} {...EDGE} />
    </>
  ),
  pedidos: (
    <>
      <path d="M2.5 6.6a2.1 2.1 0 0 1 2.1-2.1h4.8l2.1 2.1h7.9a2.1 2.1 0 0 1 2.1 2.1V11h-19Z" fill={SOLID} />
      <rect x="2.5" y="8.6" width="19" height="11.9" rx="2.3" fill={GLASS} {...EDGE} />
    </>
  ),
  clientes: (
    <>
      <circle cx="15.2" cy="7.4" r="3.3" fill={SOLID} />
      <path d="M9 19.6c0-3.7 2.7-6.2 6.2-6.2s6.2 2.5 6.2 6.2v.6H9Z" fill={SOLID} />
      <circle cx="7.4" cy="10.4" r="2.5" fill={GLASS} {...EDGE} />
      <path d="M1.8 20.6c0-3.1 2.4-5.2 5.6-5.2s5.6 2.1 5.6 5.2v.4H1.8Z" fill={GLASS} {...EDGE} />
    </>
  ),
  caixa: (
    <>
      <circle cx="15.5" cy="8.5" r="6" fill={SOLID} />
      <rect x="2.5" y="10" width="14.5" height="10.5" rx="2.6" fill={GLASS} {...EDGE} />
    </>
  ),
  loja: (
    <>
      <path d="M8 7.2V6a4 4 0 0 1 8 0v1.2h-1.8V6a2.2 2.2 0 0 0-4.4 0v1.2Z" fill={SOLID} />
      <path d="M4.2 8.4a1.4 1.4 0 0 1 1.4-1.3h12.8a1.4 1.4 0 0 1 1.4 1.3l.9 11.4a1.6 1.6 0 0 1-1.6 1.7H4.9a1.6 1.6 0 0 1-1.6-1.7Z" fill={GLASS} {...EDGE} />
      <circle cx="12" cy="13.6" r="2.6" fill={SOLID} />
    </>
  ),
};

export default function PlaceIcon({ name, className = "size-[22px]" }: { name: PlaceIconName; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false" className={`flex-none ${className}`}>
      {SHAPES[name]}
    </svg>
  );
}

/** The two gradients every PlaceIcon paints with, once per page (in the Shell). */
export function PlaceIconDefs() {
  return (
    <svg width="0" height="0" aria-hidden="true" focusable="false" className="absolute">
      <defs>
        <linearGradient id="ico-solid" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" style={{ stopColor: "var(--ico-solid-1)" }} />
          <stop offset="1" style={{ stopColor: "var(--ico-solid-2)" }} />
        </linearGradient>
        <linearGradient id="ico-glass" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" style={{ stopColor: "var(--ico-glass-1)" }} />
          <stop offset="1" style={{ stopColor: "var(--ico-glass-2)" }} />
        </linearGradient>
      </defs>
    </svg>
  );
}
