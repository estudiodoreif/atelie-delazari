"use client";

import { Undo2 } from "@/painel/ui/dinheiro/simbolos";
import { useTransition } from "react";
import { useAvisar } from "@/painel/ui/dinheiro/avisos";
import { BotaoAcao } from "@/painel/ui/dinheiro/ui";
import { restaurarOcorrencia } from "@/painel/dinheiro/dados/acoes-recorrentes";
import { mesLongo } from "@/painel/dinheiro/lib/formato";

/**
 * Conta que se repete, excluída de um mês ("Excluir só deste mês"): devolve a conta àquele mês. `pequeno`, só o ícone,
 * para a célula da Projeção.
 */
export function Devolver({ recorrenteId, mes, descricao, pequeno = false }: { recorrenteId: string; mes: string; descricao: string; pequeno?: boolean }) {
  const avisar = useAvisar();
  const [pendente, iniciar] = useTransition();
  return (
    <BotaoAcao
      icone={Undo2}
      pequeno={pequeno}
      carregando={pendente}
      aria-label={pequeno ? `Devolver ${descricao} a ${mesLongo(mes)}` : undefined}
      title={pequeno ? "Devolver a este mês" : undefined}
      onClick={() =>
        iniciar(async () => {
          const r = await restaurarOcorrencia({ recorrenteId, mes });
          if (!r.ok) return avisar({ texto: r.erro, tipo: "erro" });
          avisar({ texto: `${descricao} voltou para ${mesLongo(mes)}.` });
        })
      }
    >
      {pequeno ? null : "Devolver a este mês"}
    </BotaoAcao>
  );
}
