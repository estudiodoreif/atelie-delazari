import type { ItemDoMes } from "@/painel/dinheiro/motor";
import type { Edicao } from "./contexto";

/** Dados de edição de um item da projeção: avulsos vêm do banco (`avulsos`); ocorrências de recorrentes, do próprio item. */
export function edicaoDoItem(item: ItemDoMes, avulsos: Map<string, Edicao>): Edicao | undefined {
  if (item.origem === "recorrente") {
    return {
      origem: "recorrente",
      recorrenteId: item.origemId,
      mes: item.mes,
      natureza: item.grupo === "receita" ? "receita" : "despesa",
      descricao: item.descricao,
      valor: item.valor,
      realizado: item.realizado,
      noDebito: item.grupo === "debito",
    };
  }
  if (item.origem === "parcela" && item.parcela) {
    return {
      origem: "parcela",
      compraId: item.origemId,
      numero: item.parcela.numero,
      total: item.parcela.total,
      mes: item.mes,
      descricao: item.descricao,
      valor: item.valor,
      realizado: item.realizado,
    };
  }
  return avulsos.get(item.id);
}
