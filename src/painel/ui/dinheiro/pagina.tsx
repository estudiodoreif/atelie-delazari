import type { ReactNode } from "react";
import { PlaceTabs, PlaceTitleIcon } from "@/painel/ui/PlaceTabs";
import { Voltar } from "./voltar";

/** Título grande da página (v4: Barlow Condensed, com o ícone do lugar e as abas de Finanças embaixo), subtítulo e ações à direita. */
export function CabecalhoPagina({
  titulo,
  subtitulo,
  voltar,
  children,
}: {
  titulo: ReactNode;
  subtitulo?: ReactNode;
  /** Para onde o "Voltar" do celular leva quando não há página anterior. */
  voltar?: string;
  children?: ReactNode;
}) {
  return (
    <header className="px-5 pt-6 pb-6 md:px-8 lg:pt-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex min-w-0 items-center gap-4">
          <PlaceTitleIcon otherwise={voltar ? <Voltar padrao={voltar} /> : null} />
          <div className="min-w-0">
            <h1 className="titulo text-[2.5rem] leading-none md:text-[3.25rem]">{titulo}</h1>
            {subtitulo ? <p className="mt-2 max-w-xl text-[0.9375rem] text-cinza">{subtitulo}</p> : null}
          </div>
        </div>
        {children}
      </div>
      <PlaceTabs className="mt-6" />
    </header>
  );
}

/** Superfície de conteúdo: um cartão branco com borda fina e cantos grandes. */
export function Cartao({ children, className = "", como: Tag = "div", ...props }: { children: ReactNode; className?: string; como?: "div" | "section" | "aside" } & Record<string, unknown>) {
  return (
    <Tag {...props} className={`superficie p-5 md:p-6 ${className}`}>
      {children}
    </Tag>
  );
}
