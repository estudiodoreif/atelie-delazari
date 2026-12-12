/**
 * Compra perto do fechamento do cartão. O banco às vezes só processa uma compra dias depois de feita, e ela cai na
 * fatura seguinte, mesmo com a data antes do fechamento. O Planej continua usando a data (RM49); aqui só se decide
 * quando avisar. Puro: sem relógio, a data vem de fora.
 */

/** Até quantos dias antes do fechamento (contando o próprio dia) o Lançar avisa. */
export const DIAS_DE_AVISO = 2;

const diasNoMes = (ano: number, mes: number) => new Date(Date.UTC(ano, mes, 0)).getUTCDate();

/** Quantos dias faltam da compra ("AAAA-MM-DD") até o próximo fechamento: 0 no dia do fechamento. */
export function diasAteOFechamento(dataCompra: string, diaFechamento: number): number {
  const [ano, mes, dia] = dataCompra.split("-").map(Number);
  // Fechamento no dia 31 num mês de 30 dias fecha no último dia.
  const fechaEsteMes = Math.min(diaFechamento, diasNoMes(ano, mes));
  if (dia <= fechaEsteMes) return fechaEsteMes - dia;
  const [anoSeguinte, mesSeguinte] = mes === 12 ? [ano + 1, 1] : [ano, mes + 1];
  return diasNoMes(ano, mes) - dia + Math.min(diaFechamento, diasNoMes(anoSeguinte, mesSeguinte));
}

/** Se a compra foi feita no dia do fechamento ou até DIAS_DE_AVISO dias antes. Sem fechamento cadastrado, não avisa. */
export function compraPertoDoFechamento(dataCompra: string | undefined, diaFechamento: number | null | undefined): boolean {
  if (!dataCompra || !diaFechamento || !/^\d{4}-\d{2}-\d{2}$/.test(dataCompra)) return false;
  return diasAteOFechamento(dataCompra, diaFechamento) <= DIAS_DE_AVISO;
}
