import type { ReactNode } from "react";
import { Icone } from "@/painel/ui/dinheiro/icone";

/**
 * Peças visuais do onboarding (docs/marca-planej.md, "Forma e componentes"): o Palco com anéis atrás da
 * ilustração, a barra de etapas em segmentos e o esqueleto de cada tela (voltar, conteúdo, rodapé com um botão).
 */

/**
 * Dinheiro in the studio (23/11/2026): Planej's illustrations stay in Planej. The stage keeps its place and size,
 * as two gray rings with the matching icon, in the studio's quiet look.
 */
const ICONE_DA_ILUSTRACAO: [RegExp, Parameters<typeof Icone>[0]["nome"]][] = [
  [/lupa/, "buscar"],
  [/cofrinho/, "cofrinho"],
  [/cartao/, "cartao"],
  [/moeda/, "moeda"],
  [/preocupado|alerta/, "alerta"],
];

export function Palco({ src, tamanho = 220, children }: { src: string; alt?: string; tamanho?: number; cantos?: boolean; children?: ReactNode }) {
  const icone = ICONE_DA_ILUSTRACAO.find(([r]) => r.test(src))?.[1] ?? "moeda";
  return (
    <div aria-hidden className="relative grid shrink-0 place-items-center" style={{ width: tamanho, height: tamanho }}>
      <span className="absolute inset-0 rounded-full bg-[var(--panel)]" />
      <span className="absolute inset-[18%] rounded-full bg-[var(--hover)]" />
      <span className="relative text-[var(--ink-soft)]">
        <Icone nome={icone} tamanho={Math.round(tamanho * 0.26)} />
      </span>
      {children}
    </div>
  );
}

/** Etapas em segmentos: um por etapa, os feitos em verde. */
export function Passos({ total, atual }: { total: number; atual: number }) {
  return (
    <div role="img" aria-label={`Etapa ${atual} de ${total}`} className="flex flex-1 gap-1">
      {Array.from({ length: total }, (_, i) => (
        <span key={i} className={`h-1.5 flex-1 rounded-full ${i < atual ? "bg-tinta" : "bg-linha"}`} />
      ))}
    </div>
  );
}

/** Cartãozinho flutuante sobre a ilustração: ícone, rótulo pequeno e um valor. */
export function Destaque({ icone, rotulo, valor, className = "" }: { icone: Parameters<typeof Icone>[0]["nome"]; rotulo: string; valor: string; className?: string }) {
  return (
    <div className={`absolute flex items-center gap-2.5 rounded-[1.125rem] bg-papel py-2 pr-3.5 pl-2 text-left shadow-flutuante ${className}`}>
      <span className="grid size-9 place-items-center rounded-xl bg-verde-claro">
        <Icone nome={icone} tamanho={18} />
      </span>
      <span className="grid">
        <span className="text-[0.6875rem] leading-tight text-cinza">{rotulo}</span>
        <span className="text-[0.9375rem] leading-tight font-semibold">{valor}</span>
      </span>
    </div>
  );
}

/** Uma tela do onboarding: topo com voltar e etapas, o conteúdo e o rodapé com as ações. */
export function Tela({
  voltar,
  passos,
  children,
  rodape,
  centro = false,
}: {
  voltar?: () => void;
  passos?: { total: number; atual: number };
  children: ReactNode;
  rodape?: ReactNode;
  centro?: boolean;
}) {
  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-md flex-col">
      <div className="flex min-h-[4.5rem] items-center gap-4 px-5 pt-4">
        {voltar ? (
          <button type="button" onClick={voltar} aria-label="Voltar" className="grid size-10 shrink-0 place-items-center rounded-full bg-papel shadow-cartao">
            <Icone nome="voltar" />
          </button>
        ) : null}
        {passos ? <Passos {...passos} /> : null}
      </div>
      <div className={`flex flex-1 flex-col px-6 pt-4 ${centro ? "items-center text-center" : ""}`}>{children}</div>
      {rodape ? <div className="sticky bottom-0 grid gap-2.5 border-t border-linha bg-papel/90 backdrop-blur-md px-5 pt-6 pb-[max(1.5rem,env(safe-area-inset-bottom))]">{rodape}</div> : null}
    </div>
  );
}

/** Selo de confiança: o arquivo é lido no aparelho. */
export function SeloSeguro({ children = "O arquivo é lido no seu aparelho. Guardamos só o que você confirmar." }: { children?: ReactNode }) {
  return (
    <p className="flex items-center justify-center gap-2 text-[0.8125rem] text-cinza">
      <Icone nome="escudo" tamanho={18} />
      {children}
    </p>
  );
}

/** Cartão de dica: ícone em dois tons e texto curto. */
export function Dica({ icone, children }: { icone: Parameters<typeof Icone>[0]["nome"]; children: ReactNode }) {
  return (
    <div className="flex items-start gap-3 rounded-[1.125rem] bg-papel p-3.5 text-left text-sm shadow-cartao">
      <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-verde-claro">
        <Icone nome={icone} tamanho={18} />
      </span>
      <span className="pt-1.5">{children}</span>
    </div>
  );
}
