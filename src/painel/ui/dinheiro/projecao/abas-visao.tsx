"use client";

import { ChevronLeft, ChevronRight } from "@/painel/ui/dinheiro/simbolos";
import Link from "next/link";

/**
 * Com provisões (o que vai sair, padrão) ou só o real, para conferir com o app do banco e do cartão: sem o que
 * ainda resta das provisões, nos totais, nas linhas e nos saldos (RM53).
 */
export function AlternarProvisoes({ mostrar }: { mostrar: boolean }) {
  const opcoes = [
    { valor: true, rotulo: "Com reservas" },
    { valor: false, rotulo: "Só o real" },
  ];
  return (
    <nav aria-label="Reservas na projeção" className="inline-flex items-center text-sm">
      <span className="inline-flex rounded-[12px] bg-nevoa p-1">
        {opcoes.map((o) => (
          <Link
            key={o.rotulo}
            href={`/painel/dinheiro/meses?prov=${o.valor ? "1" : "0"}`}
            scroll={false}
            aria-current={o.valor === mostrar ? "true" : undefined}
            onClick={() => {
              document.cookie = `provisoes=${o.valor ? "1" : "0"}; path=/; max-age=31536000; samesite=lax`;
            }}
            className="flex min-h-9 items-center rounded-[10px] px-3.5 font-medium aria-[current=true]:bg-papel aria-[current=true]:font-semibold aria-[current=true]:shadow-cartao"
          >
            {o.rotulo}
          </Link>
        ))}
      </span>
    </nav>
  );
}

/** Meses que já passaram ficam ocultos; um toque mostra (ou volta a ocultar). A escolha fica num cookie. */
export function AlternarAnteriores({ mostrar, quantos }: { mostrar: boolean; quantos: number }) {
  if (!quantos) return null;
  return (
    <Link
      href={`/painel/dinheiro/meses?ant=${mostrar ? "0" : "1"}`}
      scroll={false}
      onClick={() => {
        document.cookie = `anteriores=${mostrar ? "0" : "1"}; path=/; max-age=31536000; samesite=lax`;
      }}
      className="inline-flex min-h-10 items-center gap-1.5 rounded-[10px] bg-papel px-3.5 text-sm font-medium shadow-[0_0_0_1px_var(--linha)] transition-colors hover:bg-verde-claro"
    >
      {mostrar ? (
        <>
          Ocultar meses anteriores <ChevronRight aria-hidden className="size-4" />
        </>
      ) : (
        <>
          <ChevronLeft aria-hidden className="size-4" /> {quantos === 1 ? "Ver o mês anterior" : `Ver ${quantos} meses anteriores`}
        </>
      )}
    </Link>
  );
}
