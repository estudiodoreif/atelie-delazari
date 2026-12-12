import type { Centavos } from "@/painel/dinheiro/motor";

/**
 * Lê um valor de extrato direto em centavos, sem passar por número com decimais (regra técnica 1).
 * Aceita "-1500.00", "1500", "1.234,56", "-12,3", "R$ 50,00" e "(50,00)" (negativo de planilha).
 * `decimal` diz qual é o separador decimal; sem ele, o último "," ou "." seguido de 1 ou 2 dígitos.
 */
export function centavosDoTexto(texto: string, decimal?: "," | "."): Centavos | null {
  let t = texto.trim().replace(/\s/g, "").replace(/R\$/gi, "").replace("−", "-");
  let negativo = false;
  if (/^\(.*\)$/.test(t)) {
    negativo = true;
    t = t.slice(1, -1);
  }
  if (t.startsWith("-")) negativo = !negativo;
  if (t.endsWith("-")) negativo = !negativo;
  t = t.replace(/^[-+]|-$/g, "");
  if (!t || !/^[\d.,]+$/.test(t)) return null;
  const sep = decimal ?? (/[.,]\d{1,2}$/.test(t) ? t.charAt(t.search(/[.,]\d{1,2}$/)) : undefined);
  let inteiro = t;
  let fracao = "";
  if (sep && t.includes(sep)) {
    const i = t.lastIndexOf(sep);
    inteiro = t.slice(0, i);
    fracao = t.slice(i + 1);
  }
  inteiro = inteiro.replace(/[.,]/g, "");
  if (!/^\d*$/.test(inteiro) || !/^\d{0,2}$/.test(fracao)) return null;
  const centavos = Number(inteiro || "0") * 100 + Number(fracao.padEnd(2, "0"));
  if (!Number.isSafeInteger(centavos)) return null;
  return negativo ? -centavos : centavos;
}

/** "17/10/2026", "17/10/26", "2026-10-17", "20261017" ou "20261017120000[-3:BRT]" → "2026-10-17". */
export function dataDoTexto(texto: string): string | null {
  const t = texto.trim();
  let m = /^(\d{4})(\d{2})(\d{2})/.exec(t);
  if (m) return validar(m[1], m[2], m[3]);
  m = /^(\d{4})-(\d{2})-(\d{2})/.exec(t);
  if (m) return validar(m[1], m[2], m[3]);
  m = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{2}|\d{4})\b/.exec(t);
  if (m) return validar(m[3].length === 2 ? `20${m[3]}` : m[3], m[2].padStart(2, "0"), m[1].padStart(2, "0"));
  return null;
}

function validar(ano: string, mes: string, dia: string): string | null {
  const a = Number(ano);
  const m = Number(mes);
  const d = Number(dia);
  if (m < 1 || m > 12 || d < 1 || d > 31 || a < 2000 || a > 2100) return null;
  const data = new Date(Date.UTC(a, m - 1, d));
  if (data.getUTCMonth() !== m - 1) return null;
  return `${ano}-${mes}-${dia}`;
}

/** Dias entre duas datas "AAAA-MM-DD" (b − a). */
export function diasEntre(a: string, b: string): number {
  return Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86_400_000);
}

/** Uma data "AAAA-MM-DD" mais `dias`. */
export function somarDias(data: string, dias: number): string {
  return new Date(Date.parse(`${data}T00:00:00Z`) + dias * 86_400_000).toISOString().slice(0, 10);
}

export function mediana(valores: number[]): number {
  const v = [...valores].sort((a, b) => a - b);
  const meio = Math.floor(v.length / 2);
  return v.length % 2 ? v[meio] : Math.round((v[meio - 1] + v[meio]) / 2);
}
