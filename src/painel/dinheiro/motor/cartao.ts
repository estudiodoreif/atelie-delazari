import { ErroDadosMotor } from "./erros";
import { somarMeses, type Mes } from "./mes";

/** Data no formato "AAAA-MM-DD". */
export type Data = string;

/**
 * Em qual fatura (mês em que ela é paga) cai uma compra no cartão (RM49, item C1 do planejamento).
 *
 * - Compras até o dia de fechamento entram na fatura que fecha naquele mês; depois dele, na do mês seguinte.
 * - A fatura vence no mesmo mês do fechamento quando o vencimento vem depois do fechamento (ex.: fecha 9, vence 16);
 *   senão, no mês seguinte (ex.: fecha 28, vence 5).
 * - Sem dia de fechamento cadastrado, vale o padrão: a fatura do mês seguinte ao da compra (RM40).
 */
export function mesDaFatura(dataCompra: Data, diaFechamento?: number | null, diaVencimento?: number | null): Mes {
  const partes = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dataCompra);
  if (!partes) throw new ErroDadosMotor(`Data inválida: "${dataCompra}". Use AAAA-MM-DD.`);
  const mesCompra: Mes = `${partes[1]}-${partes[2]}`;
  const dia = Number(partes[3]);
  if (!diaFechamento) return somarMeses(mesCompra, 1);

  const mesFechamento = dia <= diaFechamento ? mesCompra : somarMeses(mesCompra, 1);
  const venceNoMesmoMes = !diaVencimento || diaVencimento > diaFechamento;
  return venceNoMesmoMes ? mesFechamento : somarMeses(mesFechamento, 1);
}
