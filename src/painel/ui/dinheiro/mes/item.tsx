"use client";

import { Check, Clock } from "@/painel/ui/dinheiro/simbolos";
import { useOptimistic, useTransition, type CSSProperties, type ReactNode, type Ref } from "react";
import { useAvisar } from "@/painel/ui/dinheiro/avisos";
import { usePainelLancar, type Edicao } from "@/painel/ui/dinheiro/lancar/contexto";
import { alternarSituacao } from "@/painel/dinheiro/dados/acoes";
import { alternarParcela } from "@/painel/dinheiro/dados/acoes-parcelas";
import { alternarOcorrencia } from "@/painel/dinheiro/dados/acoes-recorrentes";
import { formatarNumero } from "@/painel/dinheiro/lib/formato";
import { QuadradoIcone, type NomeIcone } from "@/painel/ui/dinheiro/icone";

export type ItemVisivel = {
  id: string;
  descricao: string;
  valor: number;
  realizado: boolean;
  /** Ainda previsto num mês que já passou (RM43). */
  atrasado: boolean;
  estorno: boolean;
  receita: boolean;
  recorrente: boolean;
  parcela?: { numero: number; total: number };
  jaNoSaldoInicial: boolean;
  /** Lançamento avulso ou parcela: pode mudar de posição (arrastar). */
  reordenavel?: boolean;
  /** Posição escolhida pelo usuário no bloco. */
  ordem?: number;
  observacao?: string | null;
  edicao?: Edicao;
  /** Data da compra (AAAA-MM-DD), quando existe (item 2.1). */
  data?: string | null;
  /** Item do cartão: a situação é da fatura inteira (Fatura paga), então a linha não tem etiqueta própria. */
  naFatura?: boolean;
  /** Linha de apoio no Início: "vence sexta", "de setembro". */
  nota?: string;
};

/** Alterna a situação de qualquer item editável: lançamento, receita, recebimento PJ ou ocorrência de recorrente. */
export async function alternarItem(edicao: Edicao) {
  if (edicao.origem === "recorrente") return alternarOcorrencia({ recorrenteId: edicao.recorrenteId, mes: edicao.mes });
  if (edicao.origem === "parcela") return alternarParcela({ compraId: edicao.compraId, numero: edicao.numero });
  return alternarSituacao({ origem: edicao.origem, id: edicao.id });
}

/**
 * Uma linha do detalhe do mês (T21): descrição, valor e situação.
 * A situação muda com um toque e aparece na hora (E04); se o servidor recusar, volta e avisa (E09).
 * Pago em verde com ✓, atrasado em âmbar com relógio, previsto neutro: sempre com texto, nunca só cor.
 */
export function Item({
  item,
  alca,
  liRef,
  liStyle,
  arrastando = false,
}: {
  item: ItemVisivel;
  /** Alça de arrastar (Reorganizar), quando a linha pode mudar de posição. */
  alca?: ReactNode;
  liRef?: Ref<HTMLLIElement>;
  liStyle?: CSSProperties;
  arrastando?: boolean;
}) {
  const { abrir } = usePainelLancar();
  const avisar = useAvisar();
  const [, iniciar] = useTransition();
  const [realizado, setRealizado] = useOptimistic(item.realizado);
  const rotuloFeito = item.receita ? "Recebida" : "Paga";
  const editavel = Boolean(item.edicao);
  const atrasado = item.atrasado && !realizado;

  function alternar() {
    if (!item.edicao) return;
    const edicao = item.edicao;
    iniciar(async () => {
      setRealizado(!realizado);
      const r = await alternarItem(edicao);
      if (!r.ok) avisar({ texto: r.erro, tipo: "erro" });
    });
  }

  const estiloSituacao = realizado
    ? "bg-pago-fundo text-pago"
    : atrasado
      ? "bg-atrasado-fundo text-atrasado"
      : "bg-nevoa text-cinza hover:bg-linha";
  const icone: NomeIcone = item.receita ? "salario" : item.parcela || item.naFatura ? "cartao" : item.recorrente ? "repete" : "moeda";

  return (
    <li
      ref={liRef}
      style={liStyle}
      className={`relative flex items-center gap-3 py-3 ${arrastando ? "z-10 rounded-controle bg-papel px-2 shadow-flutuante" : ""}`}
    >
      {alca}
      <QuadradoIcone nome={icone} tom={atrasado ? "atrasado" : "nevoa"} />
      <button
        type="button"
        onClick={() => item.edicao && abrir({ edicao: item.edicao })}
        disabled={!editavel}
        className="flex min-h-11 min-w-0 flex-1 items-center gap-2 text-left disabled:cursor-default"
        aria-label={editavel ? `Editar ${item.descricao}` : undefined}
      >
        <span className="min-w-0">
          <span className="block font-medium break-words">
            {item.descricao || (item.receita ? "Receita" : "Sem descrição")}
            {item.parcela ? <span className="numero ml-1.5 text-cinza">{`${item.parcela.numero}/${item.parcela.total}`}</span> : null}
            {item.recorrente ? <span className="sr-only"> (conta fixa)</span> : null}
          </span>
          {item.nota ? <span className="block text-[0.8125rem] text-cinza">{item.nota}</span> : null}
          {item.data ? <span className="block text-[0.8125rem] text-cinza">{`${item.data.slice(8, 10)}/${item.data.slice(5, 7)}`}</span> : null}
          {item.estorno ? <span className="block text-[0.8125rem] text-cinza">Estorno</span> : null}
          {item.jaNoSaldoInicial ? <span className="block text-[0.8125rem] text-cinza">Já estava no saldo inicial, não conta</span> : null}
          {item.observacao ? <span className="block truncate text-[0.8125rem] text-cinza">{item.observacao}</span> : null}
        </span>
      </button>
      <span className="flex shrink-0 flex-col items-end gap-1">
        <span className={`numero font-semibold ${item.jaNoSaldoInicial ? "text-cinza line-through" : item.receita ? "text-pago" : ""}`}>
          {item.receita ? "+ " : ""}
          {formatarNumero(item.valor)}
        </span>
        {item.naFatura ? null : (
          <button
            type="button"
            onClick={alternar}
            disabled={!editavel}
            aria-pressed={realizado}
            aria-label={`${item.descricao}: ${realizado ? rotuloFeito.toLowerCase() : atrasado ? "atrasada" : "prevista"}. Tocar para marcar como ${realizado ? "prevista" : rotuloFeito.toLowerCase()}.`}
            className={`inline-flex min-h-7 items-center justify-center gap-1 rounded-[8px] px-2.5 text-xs font-semibold transition-colors ${estiloSituacao} disabled:opacity-60`}
          >
            {realizado ? <Check aria-hidden className="size-3.5" /> : atrasado ? <Clock aria-hidden className="size-3.5" /> : null}
            {realizado ? rotuloFeito : atrasado ? "Atrasada" : "Prevista"}
          </button>
        )}
      </span>
    </li>
  );
}
