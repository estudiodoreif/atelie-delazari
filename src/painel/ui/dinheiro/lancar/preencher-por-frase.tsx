"use client";

import { useState } from "react";
import { Botao } from "@/painel/ui/dinheiro/ui";
import { normalizarDescricao } from "@/painel/dinheiro/lib/categorias";
import { lerFrase } from "@/painel/dinheiro/lib/frase";
import { sugerirCategoria } from "./categoria";
import type { Ambiente, PedidoPainel } from "./contexto";
import { mesSugerido } from "./form-despesa";

/**
 * O que uma frase vira no formulário completo: tipo, e o rascunho com descrição, valor, forma (a da frase, ou a usada
 * da última vez com essa descrição), data, mês, categoria e parcelas. O mesmo que o campo de frase do Início entende.
 */
export function pedidoDaFrase(frase: string, ambiente: Ambiente): PedidoPainel {
  const lida = lerFrase(frase, { hoje: ambiente.hoje, cartoes: ambiente.cartoes, clientesPJ: ambiente.clientesPJ });
  const despesa = lida.tipo === "despesa";
  const descricao = lida.descricao ?? "";
  const forma = lida.forma ?? ambiente.historicoFormas[normalizarDescricao(descricao)] ?? "debito";
  return {
    tipo: despesa ? "despesa" : "receita",
    tipoReceita: lida.tipo === "pj" ? "pj" : undefined,
    rascunho: {
      descricao: descricao || undefined,
      valor: lida.valor,
      forma: despesa ? forma : undefined,
      data: lida.data,
      mes: despesa ? mesSugerido(forma, lida.data, ambiente.cartoes) : lida.data.slice(0, 7),
      categoriaId: despesa ? sugerirCategoria(descricao, ambiente) : undefined,
      parcelas: despesa ? lida.parcelas : undefined,
      valorEhParcela: lida.valorEhParcela,
      estorno: lida.estorno,
    },
  };
}

/**
 * No topo do painel Lançar: uma frase preenche o formulário de baixo ("mercado 87,50 nubank ontem"), que continua
 * à vista para conferir e salvar. Um atalho, não um caminho à parte: o salvar é o do formulário.
 */
export function PreencherPorFrase({ ambiente, aoPreencher }: { ambiente: Ambiente; aoPreencher: (pedido: PedidoPainel) => void }) {
  const [frase, setFrase] = useState("");
  return (
    <form
      noValidate
      className="mb-5 border-b border-linha pb-5"
      onSubmit={(e) => {
        e.preventDefault();
        if (frase.trim()) aoPreencher(pedidoDaFrase(frase, ambiente));
      }}
    >
      <label htmlFor="painel-frase" className="block text-sm font-medium">
        Preencher por frase
      </label>
      <div className="mt-1 flex gap-2">
        <input
          id="painel-frase"
          value={frase}
          onChange={(e) => setFrase(e.target.value)}
          placeholder="mercado 87,50 ontem"
          autoComplete="off"
          enterKeyHint="done"
          aria-describedby="painel-frase-dica"
          className="block min-h-11 w-full min-w-0 border border-campo bg-papel px-3.5 text-base text-tinta placeholder:text-cinza hover:border-tinta focus:border-tinta rounded-[var(--raio)]"
        />
        <Botao type="submit" variante="secundario" disabled={!frase.trim()} className="shrink-0">
          Preencher
        </Botao>
      </div>
      <p id="painel-frase-dica" className="mt-1.5 text-sm text-cinza">
        Opcional: escreva o gasto numa frase e os campos abaixo se preenchem.
      </p>
    </form>
  );
}
