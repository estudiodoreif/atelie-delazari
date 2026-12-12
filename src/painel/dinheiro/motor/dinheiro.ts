import { ErroDadosMotor } from "./erros";

/** Valor em centavos inteiros (RM1). R$ 12,34 = 1234. */
export type Centavos = number;

export function validarCentavos(valor: number, campo = "valor"): void {
  if (!Number.isSafeInteger(valor)) {
    throw new ErroDadosMotor(`${campo} precisa ser um número inteiro de centavos. Recebido: ${valor}.`);
  }
}

/** Soma que falha em vez de perder precisão (CB15). */
export function somar(valores: Iterable<Centavos>): Centavos {
  let total = 0;
  for (const valor of valores) {
    total += valor;
    if (!Number.isSafeInteger(total)) {
      throw new ErroDadosMotor("Soma fora do limite seguro de centavos.");
    }
  }
  return total;
}

/**
 * Divide um total em N parcelas (RM24): cada uma vale o total ÷ N arredondado para baixo,
 * e os centavos que sobram vão para a primeira. A soma é sempre igual ao total.
 */
export function dividirEmParcelas(total: Centavos, quantidade: number): Centavos[] {
  validarCentavos(total, "total da compra");
  if (total < 0) throw new ErroDadosMotor("O total de uma compra parcelada não pode ser negativo.");
  if (!Number.isInteger(quantidade) || quantidade < 1) {
    throw new ErroDadosMotor(`Número de parcelas inválido: ${quantidade}.`);
  }
  const base = Math.floor(total / quantidade);
  const resto = total - base * quantidade;
  return Array.from({ length: quantidade }, (_, i) => (i === 0 ? base + resto : base));
}
