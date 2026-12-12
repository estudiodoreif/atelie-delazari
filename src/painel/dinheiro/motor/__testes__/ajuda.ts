import type { DadosMotor, FormaPagamento, Lancamento, Provisao, Recorrente } from "@/painel/dinheiro/motor";

export const DEBITO: FormaPagamento = { tipo: "debito" };
export const FIXA: FormaPagamento = { tipo: "fixa" };
export const CARTAO: FormaPagamento = { tipo: "cartao", cartaoId: "c6" };

/** R$ em centavos, só para deixar os testes legíveis: reais(12.34) = 1234. */
export const reais = (valor: number) => Math.round(valor * 100);

export function dadosVazios(mudancas: Partial<DadosMotor> = {}): DadosMotor {
  return {
    saldoInicial: reais(1000),
    mesInicio: "2026-10",
    lancamentos: [],
    receitas: [],
    recebimentosPJ: [],
    recorrentes: [],
    comprasParceladas: [],
    provisoes: [],
    ajustes: [],
    ...mudancas,
  };
}

let sequencia = 0;
export function gasto(mes: string, valor: number, extra: Partial<Lancamento> = {}): Lancamento {
  sequencia += 1;
  return {
    id: `l${sequencia}`,
    descricao: `gasto ${sequencia}`,
    valor: reais(valor),
    mes,
    forma: DEBITO,
    situacao: "prevista",
    ...extra,
  };
}

export function provisao(id: string, mes: string, estimado: number, extra: Partial<Provisao> = {}): Provisao {
  return { id, nome: id, estimado: reais(estimado), mesInicio: mes, mesFim: mes, excecoes: [], ...extra };
}

export function recorrenteDespesa(id: string, valor: number, mesInicio: string, extra: Partial<Recorrente> = {}): Recorrente {
  return {
    id,
    descricao: id,
    valor: reais(valor),
    mesInicio,
    excecoes: [],
    natureza: "despesa",
    forma: FIXA,
    ...extra,
  } as Recorrente;
}
