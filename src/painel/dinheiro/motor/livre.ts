import type { Centavos } from "./dinheiro";
import { compararMeses, type Mes } from "./mes";
import type { MesProjetado, Projecao } from "./tipos";

/** RM52: quanto dá para gastar hoje à vista sem deixar nenhum mês do horizonte no vermelho. */
export interface LivreParaGastar {
  /** Nunca menor que zero. */
  valor: Centavos;
  /** O mês mais apertado do horizonte (o de menor saldo final), que limita o valor. */
  mesLimite?: Mes;
  saldoLimite?: Centavos;
  /** O primeiro mês que fica negativo, se houver (aviso E07). */
  negativo?: { mes: Mes; saldo: Centavos };
  /** O mês que limita sobra menos de 10% do que sai nele. */
  apertado: boolean;
}

/** Saídas do mês: contas fixas, débito, faturas e provisões. */
export function saidasDoMes(m: MesProjetado): Centavos {
  return m.fixas + m.debito + m.totalFaturas + m.totalProvisoes;
}

/**
 * RM52. Considera do mês atual (ou do início do uso, se for depois) até `meses` meses. Um gasto à vista hoje
 * diminui o saldo deste mês e de todos os seguintes (RM8), então o limite é o menor saldo final do horizonte.
 */
export function livreParaGastar(projecao: Projecao, mesAtual: Mes, meses = 12): LivreParaGastar {
  const horizonte = projecao.meses.filter((m) => compararMeses(m.mes, mesAtual) >= 0).slice(0, meses);
  if (!horizonte.length) return { valor: 0, apertado: false };
  const limite = horizonte.reduce((menor, m) => (m.saldoFinal < menor.saldoFinal ? m : menor));
  const primeiroNegativo = horizonte.find((m) => m.saldoFinal < 0);
  const saidas = saidasDoMes(limite);
  return {
    valor: Math.max(0, limite.saldoFinal),
    mesLimite: limite.mes,
    saldoLimite: limite.saldoFinal,
    negativo: primeiroNegativo ? { mes: primeiroNegativo.mes, saldo: primeiroNegativo.saldoFinal } : undefined,
    // Inteiros: saldo < 10% das saídas, sem dividir.
    apertado: !primeiroNegativo && saidas > 0 && limite.saldoFinal * 10 < saidas,
  };
}

/** RM52: o valor livre dividido pelos dias que faltam no mês, contando hoje, arredondado para baixo no centavo. */
export function livrePorDia(valor: Centavos, diasQueFaltam: number): Centavos {
  if (!Number.isInteger(diasQueFaltam) || diasQueFaltam < 1) return valor;
  return Math.floor(valor / diasQueFaltam);
}
