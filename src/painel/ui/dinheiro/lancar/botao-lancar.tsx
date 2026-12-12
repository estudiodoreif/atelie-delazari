"use client";

import { Plus } from "@/painel/ui/dinheiro/simbolos";
import { Botao, BotaoAcao } from "@/painel/ui/dinheiro/ui";
import { usePainelLancar, type PedidoPainel } from "./contexto";

export function BotaoLancar({
  pedido,
  rotulo = "Lançar",
  variante = "principal",
  className,
}: {
  pedido?: PedidoPainel;
  rotulo?: string;
  /** `acao`: pequeno, com contorno fino, para o fim de um bloco (Detalhe do mês). */
  variante?: "principal" | "secundario" | "acao";
  className?: string;
}) {
  const { abrir } = usePainelLancar();
  if (variante === "acao") {
    return (
      <BotaoAcao icone={Plus} onClick={() => abrir(pedido)} className={className}>
        {rotulo}
      </BotaoAcao>
    );
  }
  return (
    <Botao variante={variante} onClick={() => abrir(pedido)} className={className}>
      <Plus aria-hidden className="size-4" />
      {rotulo}
    </Botao>
  );
}
