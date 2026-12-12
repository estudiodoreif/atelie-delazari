"use client";

import { usePainelLancar, type Edicao } from "@/painel/ui/dinheiro/lancar/contexto";
import { Botao } from "@/painel/ui/dinheiro/ui";

/** Abre o P04 (editar ou cancelar o parcelamento) a partir da próxima parcela não paga. */
export function EditarParcelamento({ edicao, descricao }: { edicao: Extract<Edicao, { origem: "parcela" }>; descricao: string }) {
  const { abrir } = usePainelLancar();
  return (
    <Botao variante="secundario" className="min-h-9 px-3 text-sm" onClick={() => abrir({ edicao })} aria-label={`Editar o parcelamento de ${descricao}`}>
      Editar
    </Botao>
  );
}
