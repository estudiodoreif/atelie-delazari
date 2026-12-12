import type { ReactNode } from "react";
import { Voltar } from "@/painel/ui/dinheiro/voltar";

/**
 * Uma página de Configurações (T41 a T49): Voltar no celular (para o índice), título e uma função só. O mesmo
 * envoltório em todas, para o layout de duas colunas do computador acertar o espaço num lugar só.
 */
export function PaginaConfiguracao({
  titulo,
  subtitulo,
  nivel = 1,
  children,
}: {
  titulo: string;
  subtitulo?: ReactNode;
  /** No índice do computador, Perfil aparece dentro da página "Configurações" e o título desce um nível. */
  nivel?: 1 | 2;
  children: ReactNode;
}) {
  const Titulo = nivel === 1 ? "h1" : "h2";
  return (
    <div className="max-w-2xl px-5 pb-10 md:px-6 md:pt-10 lg:px-8">
      <header className="pt-5 pb-5 md:pt-0">
        <div className="flex items-center gap-3">
          <Voltar padrao="/painel/dinheiro" />
          <Titulo className="titulo text-[1.625rem] md:text-[2rem]">{titulo}</Titulo>
        </div>
        {subtitulo ? <p className="mt-1 text-[0.9375rem] text-cinza">{subtitulo}</p> : null}
      </header>
      <div className="space-y-4">{children}</div>
    </div>
  );
}

/** Um bloco da página, num cartão branco, com título pequeno. */
export function BlocoConfiguracao({ id, titulo, children, className = "" }: { id: string; titulo?: string; children: ReactNode; className?: string }) {
  return (
    <section id={id} aria-labelledby={titulo ? `titulo-${id}` : undefined} className={`superficie scroll-mt-6 p-5 md:p-6 ${className}`}>
      {titulo ? (
        <h2 id={`titulo-${id}`} className="mb-3 text-[1.0625rem] font-semibold">
          {titulo}
        </h2>
      ) : null}
      {children}
    </section>
  );
}
