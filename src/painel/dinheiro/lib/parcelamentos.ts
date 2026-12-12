import { somarMeses, type CompraParcelada, type Mes, type Parcela } from "@/painel/dinheiro/motor";

/** Resumo de uma compra parcelada para a tela Cartões e parcelamentos (T23). */
export type ParcelamentoResumo = {
  compra: CompraParcelada;
  /** A próxima parcela ainda não paga (a de número mais baixo). */
  proxima?: Parcela;
  faltaPagar: number;
  ultimoMes: Mes;
};

const aberta = (p: Parcela) => p.situacao !== "paga" && !p.jaNoSaldoInicial;

/**
 * Ativos (com alguma parcela não paga), do que termina antes para o que termina depois; concluídos à parte.
 * "Livre de parcelas" é o mês seguinte à última parcela de todas as compras ativas.
 */
export function resumirParcelamentos(compras: CompraParcelada[]) {
  const resumos: ParcelamentoResumo[] = compras
    .filter((c) => c.parcelas.length)
    .map((compra) => {
      const abertas = compra.parcelas.filter(aberta).sort((a, b) => a.numero - b.numero);
      return {
        compra,
        proxima: abertas[0],
        faltaPagar: abertas.reduce((s, p) => s + p.valor, 0),
        ultimoMes: compra.parcelas.map((p) => p.mes).sort().at(-1)!,
      };
    });
  const ativos = resumos.filter((r) => r.proxima).sort((a, b) => a.ultimoMes.localeCompare(b.ultimoMes) || a.compra.descricao.localeCompare(b.compra.descricao, "pt-BR"));
  const concluidos = resumos.filter((r) => !r.proxima).sort((a, b) => b.ultimoMes.localeCompare(a.ultimoMes));
  const ultimo = ativos.map((r) => r.ultimoMes).sort().at(-1);
  return {
    ativos,
    concluidos,
    faltaPagar: ativos.reduce((s, r) => s + r.faltaPagar, 0),
    livreEm: ultimo ? somarMeses(ultimo, 1) : undefined,
  };
}
