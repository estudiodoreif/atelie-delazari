import "server-only";
import { mesDeHoje } from "@/painel/dinheiro/lib/formato";
import { calcularProjecao, compararMeses } from "@/painel/dinheiro/motor";
import { carregarDadosMotor } from "./leitura";

/**
 * Meses (entre `meses`) em que a fatura do cartão já está paga: tem itens e todos estão pagos (RM11).
 * No cartão, a situação é da fatura, não de cada compra: um gasto novo numa fatura paga já entra pago.
 * `ignorar` tira da conta o próprio lançamento que está sendo editado.
 */
export async function mesesComFaturaPaga(usuarioId: string, cartaoId: string, meses: string[], ignorar?: string): Promise<Set<string>> {
  const pagas = new Set<string>();
  const dados = await carregarDadosMotor(usuarioId);
  if (!dados || !meses.length) return pagas;
  const ultimo = meses.reduce((a, b) => (compararMeses(a, b) >= 0 ? a : b));
  if (compararMeses(ultimo, dados.mesInicio) < 0) return pagas;
  const projecao = calcularProjecao(dados, { mesAtual: mesDeHoje(), quantidadeMeses: compararMeses(ultimo, dados.mesInicio) + 1 });
  for (const m of projecao.meses) {
    if (!meses.includes(m.mes)) continue;
    const itens = m.itens.filter((i) => i.grupo === "cartao" && i.cartaoId === cartaoId && !i.jaNoSaldoInicial && i.id !== ignorar);
    if (itens.length && itens.every((i) => i.realizado)) pagas.add(m.mes);
  }
  return pagas;
}
