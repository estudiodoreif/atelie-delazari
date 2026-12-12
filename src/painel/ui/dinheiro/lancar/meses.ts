import { compararMeses, intervaloDeMeses, somarMeses, type Mes } from "@/painel/dinheiro/motor";
import type { Ambiente } from "./contexto";

/** Meses que podem ser escolhidos: do início do uso até dois anos à frente. Inclui o mês já escolhido, se estiver fora. */
export function opcoesDeMes(ambiente: Ambiente, escolhido?: Mes): Mes[] {
  const ultimo = somarMeses(ambiente.mesAtual, 24);
  const meses = intervaloDeMeses(ambiente.mesInicio, Math.max(compararMeses(ultimo, ambiente.mesInicio) + 1, 1));
  if (escolhido && !meses.includes(escolhido)) meses.push(escolhido);
  return meses.sort(compararMeses);
}
