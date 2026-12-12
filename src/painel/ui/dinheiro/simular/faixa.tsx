"use client";

import { ChevronRight, FlaskConical } from "@/painel/ui/dinheiro/simbolos";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useSyncExternalStore } from "react";
import { formatarReais } from "@/painel/dinheiro/lib/formato";
import { EVENTO_SIMULACAO, lerCenario } from "./estado";

function assinar(aviso: () => void) {
  window.addEventListener(EVENTO_SIMULACAO, aviso);
  window.addEventListener("storage", aviso);
  return () => {
    window.removeEventListener(EVENTO_SIMULACAO, aviso);
    window.removeEventListener("storage", aviso);
  };
}

const lerTexto = () => {
  const gastos = lerCenario()?.gastos ?? [];
  if (!gastos.length) return "";
  if (gastos.length === 1) return `${gastos[0].descricao}, ${formatarReais(gastos[0].valor)}`;
  return `${gastos.length} gastos, ${formatarReais(gastos.reduce((soma, g) => soma + g.valor, 0))}`;
};

/** E16: com um cenário aberto no Simular, uma faixa discreta em todas as telas leva de volta a ele. */
export function FaixaSimulacao() {
  const caminho = usePathname();
  const texto = useSyncExternalStore(assinar, lerTexto, () => "");
  if (!texto || caminho.startsWith("/painel/dinheiro/simular")) return null;
  return (
    <div className="px-4 pt-3 md:px-8 md:pt-4">
      <Link href="/painel/dinheiro/simular" className="vidro flex items-center gap-3 rounded-full py-2.5 pr-3 pl-4 text-sm">
        <FlaskConical aria-hidden className="size-4 shrink-0" />
        <span className="min-w-0 flex-1 truncate">
          <strong className="font-semibold">Simulação aberta:</strong> {texto}
        </span>
        {/* No celular, só "Ver": o espaço fica para o gasto. */}
        <span className="inline-flex shrink-0 items-center gap-0.5 font-semibold">
          <span className="sm:hidden">Ver</span>
          <span className="hidden sm:inline">Ver, lançar ou excluir</span>
          <ChevronRight aria-hidden className="size-4" />
        </span>
      </Link>
    </div>
  );
}
