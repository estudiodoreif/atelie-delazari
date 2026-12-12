"use client";

import { Check, Clock } from "@/painel/ui/dinheiro/simbolos";
import { useOptimistic, useTransition } from "react";
import { useAvisar } from "@/painel/ui/dinheiro/avisos";
import { usePainelLancar } from "@/painel/ui/dinheiro/lancar/contexto";
import { alternarSituacao } from "@/painel/dinheiro/dados/acoes";
import { formatarNumero } from "@/painel/dinheiro/lib/formato";

type Recebimento = { id: string; descricao: string; valor: number; mes: string; situacao: "prevista" | "recebida" };

/** Um recebimento PJ: tocar no nome edita; tocar na situação marca como recebido (com Desfazer). */
export function LinhaRecebimento({ r, atrasado }: { r: Recebimento; atrasado: boolean }) {
  const { abrir } = usePainelLancar();
  const avisar = useAvisar();
  const [, iniciar] = useTransition();
  const [recebida, setRecebida] = useOptimistic(r.situacao === "recebida");
  const emAtraso = atrasado && !recebida;

  function alternar() {
    iniciar(async () => {
      setRecebida(!recebida);
      const res = await alternarSituacao({ origem: "recebimentoPJ", id: r.id });
      if (!res.ok) return avisar({ texto: res.erro, tipo: "erro" });
      avisar({
        texto: recebida ? `${r.descricao} voltou para previsto.` : `${r.descricao} marcado como recebido.`,
        acao: {
          rotulo: "Desfazer",
          executar: async () => {
            const d = await alternarSituacao({ origem: "recebimentoPJ", id: r.id });
            if (!d.ok) avisar({ texto: d.erro, tipo: "erro" });
          },
        },
      });
    });
  }

  return (
    <li className="flex items-center gap-3 py-2.5">
      <button
        type="button"
        onClick={() =>
          abrir({ edicao: { origem: "recebimentoPJ", id: r.id, tipo: "pj", descricao: r.descricao, valor: r.valor, mes: r.mes, situacao: r.situacao } })
        }
        className="min-h-11 min-w-0 flex-1 text-left hover:underline"
        aria-label={`Editar ${r.descricao}`}
      >
        {r.descricao}
      </button>
      <span className="numero">{formatarNumero(r.valor)}</span>
      <button
        type="button"
        onClick={alternar}
        aria-pressed={recebida}
        aria-label={`${r.descricao}: ${recebida ? "recebido" : emAtraso ? "atrasado" : "previsto"}. Tocar para marcar como ${recebida ? "previsto" : "recebido"}.`}
        className={`inline-flex min-h-8 w-[6.75rem] shrink-0 items-center justify-center gap-1 rounded-full text-[0.8125rem] font-semibold transition-colors ${
          recebida ? "bg-pago text-papel" : emAtraso ? "bg-atrasado-fundo text-atrasado" : "bg-nevoa text-grafite hover:bg-linha"
        }`}
      >
        {recebida ? <Check aria-hidden className="size-3.5" /> : emAtraso ? <Clock aria-hidden className="size-3.5" /> : null}
        {recebida ? "Recebido" : emAtraso ? "Atrasado" : "Previsto"}
      </button>
    </li>
  );
}
