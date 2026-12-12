import { ErroDadosMotor } from "./erros";

/** Competência no formato "AAAA-MM", sem dia e sem fuso (RM2). */
export type Mes = string;

const FORMATO_MES = /^(\d{4})-(0[1-9]|1[0-2])$/;

export function validarMes(mes: string, campo = "mês"): void {
  if (!FORMATO_MES.test(mes)) {
    throw new ErroDadosMotor(`${campo} inválido: "${mes}". Use o formato AAAA-MM.`);
  }
}

function paraIndice(mes: Mes): number {
  validarMes(mes);
  const [ano, numero] = mes.split("-").map(Number);
  return ano * 12 + (numero - 1);
}

function deIndice(indice: number): Mes {
  const ano = Math.floor(indice / 12);
  const numero = (indice % 12) + 1;
  return `${String(ano).padStart(4, "0")}-${String(numero).padStart(2, "0")}`;
}

export function somarMeses(mes: Mes, quantidade: number): Mes {
  return deIndice(paraIndice(mes) + quantidade);
}

/** Negativo se `a` vem antes de `b`, zero se iguais, positivo se depois. */
export function compararMeses(a: Mes, b: Mes): number {
  return paraIndice(a) - paraIndice(b);
}

/** `quantidade` meses seguidos, começando em `inicio`. */
export function intervaloDeMeses(inicio: Mes, quantidade: number): Mes[] {
  const base = paraIndice(inicio);
  return Array.from({ length: quantidade }, (_, i) => deIndice(base + i));
}

/** Verdadeiro se `mes` está entre `inicio` e `fim`, incluindo os dois. Sem `fim`, não há limite. */
export function mesNoIntervalo(mes: Mes, inicio: Mes, fim?: Mes): boolean {
  return compararMeses(mes, inicio) >= 0 && (fim === undefined || compararMeses(mes, fim) <= 0);
}
