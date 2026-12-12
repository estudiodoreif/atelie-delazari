import { compararMeses, mesDaFatura, somarMeses, type Mes } from "@/painel/dinheiro/motor";

/**
 * As faturas de um cartão hoje: a aberta (onde cai uma compra feita hoje) e, se houver, a que já fechou
 * e ainda não venceu. Sem dia de fechamento, só a aberta (no mês seguinte, como o motor faz).
 */
export function faturasDeHoje(hoje: string, mesAtual: Mes, fechamento: number | null, vencimento: number | null): { aberta: Mes; fechada: Mes | null } {
  const aberta = mesDaFatura(hoje, fechamento, vencimento);
  if (!fechamento) return { aberta, fechada: null };
  const fechada = somarMeses(aberta, -1);
  const diaHoje = Number(hoje.slice(8, 10));
  const aindaNaoVenceu = compararMeses(fechada, mesAtual) > 0 || (fechada === mesAtual && diaHoje <= (vencimento ?? 31));
  return { aberta, fechada: aindaNaoVenceu ? fechada : null };
}
