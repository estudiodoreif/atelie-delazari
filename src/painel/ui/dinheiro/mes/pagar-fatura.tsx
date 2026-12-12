"use client";

import { Check, Clock, RotateCcw } from "@/painel/ui/dinheiro/simbolos";
import { useState, useTransition } from "react";
import { useAvisar } from "@/painel/ui/dinheiro/avisos";
import { Botao, BotaoAcao } from "@/painel/ui/dinheiro/ui";
import { desfazerPagarFatura, pagarFatura, reabrirFatura } from "@/painel/dinheiro/dados/acoes-faturas";
import { formatarReais } from "@/painel/dinheiro/lib/formato";

/**
 * P06: marca todos os itens da fatura como pagos e encerra as provisões do cartão no mês.
 * Mexe em muitos itens de uma vez, então confirma com o número de itens e o valor, e o aviso traz Desfazer.
 */
export function PagarFatura({
  cartaoId,
  mes,
  nome,
  paga,
  atrasada = false,
  itens,
  total,
}: {
  cartaoId: string;
  mes: string;
  nome: string;
  paga: boolean;
  /** Fatura de um mês que já passou e ainda não foi marcada como paga. */
  atrasada?: boolean;
  /** Itens da fatura ainda não pagos. */
  itens: number;
  total: number;
}) {
  const avisar = useAvisar();
  const [confirmar, setConfirmar] = useState(false);
  const [pagando, iniciar] = useTransition();

  // No cartão, a situação é da fatura inteira: paga ou prevista, nunca item a item.
  if (paga) {
    return (
      <span className="inline-flex flex-wrap items-center gap-2">
        <span className="inline-flex min-h-9 items-center gap-1 rounded-[10px] bg-pago-fundo px-3 text-sm font-medium text-pago">
          <Check aria-hidden className="size-3.5" /> Fatura paga
        </span>
        <BotaoAcao
          icone={RotateCcw}
          carregando={pagando}
          onClick={() =>
            iniciar(async () => {
              const r = await reabrirFatura({ cartaoId, mes });
              avisar(r.ok ? { texto: `Fatura ${nome} voltou para prevista.` } : { texto: r.erro, tipo: "erro" });
            })
          }
        >
          Reabrir
        </BotaoAcao>
      </span>
    );
  }
  if (!confirmar) {
    return (
      <span className="inline-flex flex-wrap items-center gap-2">
        {atrasada ? (
          <span className="inline-flex min-h-9 items-center gap-1 rounded-[10px] bg-atrasado-fundo px-3 text-sm font-medium text-atrasado">
            <Clock aria-hidden className="size-3.5" /> Atrasada
          </span>
        ) : (
          <span className="inline-flex min-h-9 items-center rounded-[10px] bg-nevoa px-3 text-sm font-medium text-grafite">Prevista</span>
        )}
        <Botao variante="secundario" className="min-h-9 px-3 text-sm" onClick={() => setConfirmar(true)}>
          Marcar fatura como paga
        </Botao>
      </span>
    );
  }
  return (
    <div role="alertdialog" aria-labelledby={`pagar-${cartaoId}`} className="w-full rounded-[1.125rem] bg-verde-claro p-3.5 text-sm">
      <p id={`pagar-${cartaoId}`} className="font-medium">
        Marcar {itens === 1 ? "o item" : `os ${itens} itens`} da fatura {nome} como {itens === 1 ? "pago" : "pagos"}?
      </p>
      <p className="mt-1 text-grafite">
        Faça isso só depois de pagar a fatura no banco: {formatarReais(total)} saem do saldo de hoje. As reservas do {nome} neste mês são
        encerradas.
      </p>
      <div className="mt-3 flex gap-2">
        <Botao
          className="min-h-9 px-3 text-sm"
          carregando={pagando}
          onClick={() =>
            iniciar(async () => {
              const r = await pagarFatura({ cartaoId, mes });
              if (!r.ok) return avisar({ texto: r.erro, tipo: "erro" });
              setConfirmar(false);
              const registro = r.dados.desfazer;
              avisar({
                texto: `Fatura ${nome} paga: ${r.dados.itens} ${r.dados.itens === 1 ? "item marcado" : "itens marcados"}.`,
                acao: {
                  rotulo: "Desfazer",
                  executar: async () => {
                    const d = await desfazerPagarFatura(registro);
                    avisar(d.ok ? { texto: `Fatura ${nome} voltou para prevista.` } : { texto: d.erro, tipo: "erro" });
                  },
                },
              });
            })
          }
        >
          Sim, já paguei
        </Botao>
        <Botao variante="secundario" className="min-h-9 px-3 text-sm" onClick={() => setConfirmar(false)} autoFocus>
          Cancelar
        </Botao>
      </div>
    </div>
  );
}
