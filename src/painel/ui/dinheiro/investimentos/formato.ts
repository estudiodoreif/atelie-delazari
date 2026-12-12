// Formatos só da tela de Investimentos.

const dolares = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "USD" });
const cotacao = new Intl.NumberFormat("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 4 });
const porcento = new Intl.NumberFormat("pt-BR", { minimumFractionDigits: 0, maximumFractionDigits: 2 });

/** Centavos de dólar → "US$ 1.234,56". */
export const formatarDolares = (centavosDeDolar: number) => dolares.format(centavosDeDolar / 100).replace("-", "−");

/** Reais por dólar → "R$ 5,543". */
export const formatarCotacao = (valor: number) => `R$ ${cotacao.format(valor)}`;

/** 10200 → "102%". */
export const formatarPercentualCdi = (centesimos: number) => `${porcento.format(centesimos / 100)}%`;

/** Variação em % de `base` até `base + ganho`, com sinal. */
export function variacao(ganho: number, base: number): string | null {
  if (base <= 0) return null;
  const p = (ganho / base) * 100;
  return `${p > 0 ? "+" : p < 0 ? "−" : ""}${porcento.format(Math.abs(p))}%`;
}

/** "2026-11-29" → "29/11/26". */
export const dataCurta = (data: string) => `${data.slice(8, 10)}/${data.slice(5, 7)}/${data.slice(2, 4)}`;

/** "2026-11-29" → "29/11". */
export const diaEMes = (data: string) => `${data.slice(8, 10)}/${data.slice(5, 7)}`;

/** "102" ou "102,5" → 10200 ou 10250. */
export function lerPercentual(texto: string): number | null {
  const n = Number(texto.trim().replace("%", "").replace(",", "."));
  return Number.isFinite(n) && n > 0 ? Math.round(n * 100) : null;
}
