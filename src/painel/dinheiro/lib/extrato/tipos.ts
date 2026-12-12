import type { Centavos } from "@/painel/dinheiro/motor";

/**
 * Tipos do leitor de extrato (docs/importacao-extrato.md). Tudo puro: o arquivo é lido no navegador e nunca vai ao
 * servidor; o servidor só recebe a proposta que a pessoa confirmou.
 */

/** Uma linha do extrato: data "AAAA-MM-DD", descrição como veio e valor em centavos (negativo = saiu da conta). */
export type Transacao = { data: string; descricao: string; valor: Centavos };

export type Extrato = {
  formato: "ofx" | "csv";
  /** Nome do banco, quando o arquivo diz (BANKID no OFX). */
  banco?: string;
  transacoes: Transacao[];
  /** Saldo no fim do extrato (LEDGERBAL no OFX, coluna Saldo no CSV). */
  saldo?: { valor: Centavos; data: string };
};

/** O CSV não tinha colunas reconhecíveis: a tela "Qual coluna é o quê?" pede o mapeamento. */
export type PedidoDeMapeamento = {
  pedido: "mapeamento";
  colunas: string[];
  /** As 5 primeiras linhas, já divididas, para a pessoa reconhecer as colunas. */
  amostra: string[][];
  separador: string;
  linhaDoCabecalho: number;
};

/** Qual coluna é o quê (índices nas colunas do CSV). */
export type Mapeamento = { data: number; descricao: number; valor: number; saldo?: number };

export type ErroDeLeitura = { erro: "formato" | "vazio" | "grande" };

/** Uma conta que se repete: entrada (salário, outras) ou conta fixa. */
export type ItemQueSeRepete = {
  chave: string;
  descricao: string;
  valor: Centavos;
  /** Dia do mês (mediana das ocorrências). */
  dia: number;
  /** Valor que muda todo mês (luz, água): entra pela média, com nota. */
  variavel: boolean;
  categoria?: string;
  tipoReceita?: "salario" | "outras";
  /** Já aconteceu no mês atual: a ocorrência deste mês está no saldo de hoje (RM45). */
  jaNoMes: boolean;
  ocorrencias: number;
};

export type CartaoEncontrado = {
  chave: string;
  nome: string;
  diaVencimento: number;
  /** Média das faturas pagas no período. Vira a reserva mensal da fatura (o "teto do cartão", CB28). */
  faturaMedia: Centavos;
  /** A fatura deste mês já foi paga: a reserva começa no mês seguinte. */
  pagaNesteMes: boolean;
};

export type GastoDoDiaADia = {
  categoria: string;
  /** Média por mês (30 dias), arredondada em reais. */
  mediaMensal: Centavos;
  /** Quanto já saiu neste mês, até o fim do extrato. */
  gastoNoMes: Centavos;
  /** O que a reserva do mês atual ainda deixa gastar: média menos o já gasto (CI10). */
  restanteNoMes: Centavos;
};

export type LancamentoDoMes = { descricao: string; valor: Centavos; data: string; categoria?: string };

export type DeixadoDeFora = { chave: string; descricao: string; motivo: "transferencia" | "rendimento" | "estorno"; ocorrencias: number; total: Centavos };

export type Proposta = {
  banco?: string;
  formato: "ofx" | "csv";
  inicio: string;
  fim: string;
  dias: number;
  transacoes: number;
  /** Saldo de hoje sugerido. Ausente se o arquivo não traz saldo ou se o extrato é antigo (a pessoa digita). */
  saldo?: Centavos;
  avisos: {
    /** Menos de 60 dias: dá para seguir, mas acha menos coisas que se repetem. */
    periodoCurto: boolean;
    /** O extrato termina antes de ontem: o saldo é sugestão. */
    saldoDesatualizado: boolean;
    /** O extrato termina há mais de 7 dias: o saldo fica vazio e obrigatório. */
    extratoAntigo: boolean;
  };
  entradas: ItemQueSeRepete[];
  fixas: ItemQueSeRepete[];
  cartoes: CartaoEncontrado[];
  diaADia: GastoDoDiaADia[];
  lancamentosDoMes: LancamentoDoMes[];
  deixadosDeFora: DeixadoDeFora[];
};
