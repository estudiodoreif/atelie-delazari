"use client";

import { useRouter } from "next/navigation";
import { Icone } from "@/painel/ui/dinheiro/icone";

/**
 * "Voltar" das páginas que se abrem pelo Mais ou pelos atalhos do Início, só no celular
 * (no computador, a barra lateral fica sempre à vista). Volta para onde a pessoa estava;
 * se a página foi aberta direto (web app recém-aberto), vai para `padrao`.
 */
export function Voltar({ padrao }: { padrao: string }) {
  const router = useRouter();
  return (
    <button
      type="button"
      onClick={() => (window.history.length > 1 ? router.back() : router.push(padrao))}
      aria-label="Voltar"
      className="grid size-10 shrink-0 place-items-center rounded-full bg-papel shadow-cartao md:hidden"
    >
      <Icone nome="voltar" />
    </button>
  );
}
