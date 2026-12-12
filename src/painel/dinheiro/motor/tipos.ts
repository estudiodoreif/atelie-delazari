import type { Centavos } from "./dinheiro";
import type { Mes } from "./mes";

export type FormaPagamento =
  | { tipo: "fixa" }
  | { tipo: "debito" }
  | { tipo: "cartao"; cartaoId: string };

export type TipoReceita = "salario" | "outras" | "pj" | "resgate";

export type SituacaoDespesa = "prevista" | "paga";
export type SituacaoReceita = "prevista" | "recebida";

/** Ligação explícita de um gasto com a provisão de um mês (RM31, RM39). */
export interface LigacaoProvisao {
  provisaoId: string;
  mes: Mes;
}

/** Uma despesa avulsa. No cartão, `mes` é o mês da fatura (RM10). */
export interface Lancamento {
  id: string;
  descricao: string;
  /** Positivo é saída. Estorno é negativo (RM13). */
  valor: Centavos;
  mes: Mes;
  forma: FormaPagamento;
  situacao: SituacaoDespesa;
  estorno?: boolean;
  categoriaId?: string;
  provisao?: LigacaoProvisao;
  /** Só no mês de início: já saiu da conta antes do saldo inicial (RM45). */
  jaNoSaldoInicial?: boolean;
  /** Posição escolhida pelo usuário no bloco do mês. Só exibição: não muda o cálculo. */
  ordem?: number;
}

export interface Receita {
  id: string;
  tipo: Exclude<TipoReceita, "pj">;
  descricao?: string;
  valor: Centavos;
  mes: Mes;
  situacao: SituacaoReceita;
}

/** Freelance a receber. O total do mês vira a receita PJ (RM15). */
export interface RecebimentoPJ {
  id: string;
  descricao: string;
  valor: Centavos;
  mes: Mes;
  situacao: SituacaoReceita;
}

/** Mudança guardada para uma ocorrência de um molde ("só este mês", pagamento ou remoção). */
export interface ExcecaoRecorrente {
  mes: Mes;
  valor?: Centavos;
  removida?: boolean;
  situacao?: SituacaoDespesa | SituacaoReceita;
  jaNoSaldoInicial?: boolean;
}

interface RecorrenteBase {
  id: string;
  descricao: string;
  valor: Centavos;
  /** Na despesa no cartão, meses de fatura (RM22). */
  mesInicio: Mes;
  /** Inclusivo. Sem fim, gera até o último mês calculado (RM17). */
  mesFim?: Mes;
  categoriaId?: string;
  excecoes: ExcecaoRecorrente[];
}

export type Recorrente =
  | (RecorrenteBase & { natureza: "despesa"; forma: FormaPagamento })
  | (RecorrenteBase & { natureza: "receita"; tipoReceita: Exclude<TipoReceita, "pj"> });

export interface Parcela {
  numero: number;
  total: number;
  /** Mês da fatura. */
  mes: Mes;
  valor: Centavos;
  situacao: SituacaoDespesa;
  provisao?: LigacaoProvisao;
  jaNoSaldoInicial?: boolean;
  /** Posição escolhida pelo usuário no bloco do mês. Só exibição. */
  ordem?: number;
}

/** As parcelas são gravadas como linhas (stack, regra 6). Use `gerarParcelas` para criá-las. */
export interface CompraParcelada {
  id: string;
  descricao: string;
  cartaoId: string;
  categoriaId?: string;
  parcelas: Parcela[];
}

/** Molde de provisão. Uma provisão de um mês só tem `mesInicio` igual a `mesFim` (RM32). */
export interface Provisao {
  id: string;
  nome: string;
  estimado: Centavos;
  mesInicio: Mes;
  mesFim?: Mes;
  /** Sem categoria, é a provisão geral (RM46). */
  categoriaId?: string;
  /** Onde o gasto vai sair (RM47). No cartão, o mês da provisão é o mês da fatura. Só para exibição: não muda o cálculo. */
  forma?: FormaPagamento;
  /** `encerrada`: a sobra deixa de contar no saldo, como num mês que já passou (RM48). */
  excecoes: { mes: Mes; estimado?: Centavos; removida?: boolean; encerrada?: boolean }[];
}

/** Valor com sinal: positivo aumenta o saldo (RM36). */
export interface Ajuste {
  id: string;
  mes: Mes;
  valor: Centavos;
  motivo: string;
}

export interface DadosMotor {
  /** Saldo da conta no dia em que o uso começa (RM44). */
  saldoInicial: Centavos;
  mesInicio: Mes;
  lancamentos: Lancamento[];
  receitas: Receita[];
  recebimentosPJ: RecebimentoPJ[];
  recorrentes: Recorrente[];
  comprasParceladas: CompraParcelada[];
  provisoes: Provisao[];
  ajustes: Ajuste[];
}

export interface OpcoesProjecao {
  /** O motor não lê o relógio (RM4). */
  mesAtual: Mes;
  /** Padrão: 13 (o mês de início e os 12 seguintes, RM5). */
  quantidadeMeses?: number;
}

export type Grupo = "receita" | "fixa" | "debito" | "cartao" | "ajuste";

/** Uma linha que compõe um total, para a rastreabilidade (princípio 7). */
export interface ItemDoMes {
  id: string;
  origem: "lancamento" | "recorrente" | "parcela" | "receita" | "recebimentoPJ" | "ajuste";
  origemId: string;
  mes: Mes;
  grupo: Grupo;
  cartaoId?: string;
  tipoReceita?: TipoReceita;
  descricao: string;
  /** Receita e ajuste: entrada. Despesa: saída (estorno negativo). */
  valor: Centavos;
  realizado: boolean;
  estorno: boolean;
  parcela?: { numero: number; total: number };
  provisao?: LigacaoProvisao;
  categoriaId?: string;
  /** RM45: aparece no mês, mas fica fora de todo cálculo. */
  jaNoSaldoInicial: boolean;
  /** Posição escolhida pelo usuário no bloco (lançamentos e parcelas). Sem valor, vem depois dos que têm. */
  ordem?: number;
}

export interface FaturaDoMes {
  cartaoId: string;
  total: Centavos;
  situacao: "aberta" | "paga";
}

export interface ProvisaoDoMes {
  provisaoId: string;
  nome: string;
  categoriaId?: string;
  forma?: FormaPagamento;
  /** Encerrada antes de o mês passar (ex.: fatura paga, RM48). */
  encerrada: boolean;
  estimado: Centavos;
  abatido: Centavos;
  /** O que entra no saldo (RM28, RM38). */
  restante: Centavos;
  /** Quanto passou do estimado (RM30). */
  excedente: Centavos;
  /** Sobra informativa de um mês passado (RM38). */
  sobra: Centavos;
}

export interface MesProjetado {
  mes: Mes;
  tempo: "passado" | "atual" | "futuro";
  saldoAnterior: Centavos;
  receitas: { total: Centavos; porTipo: Record<TipoReceita, Centavos> };
  fixas: Centavos;
  debito: Centavos;
  faturas: FaturaDoMes[];
  totalFaturas: Centavos;
  provisoes: ProvisaoDoMes[];
  totalProvisoes: Centavos;
  ajustes: Centavos;
  saldoFinal: Centavos;
  /** RM42: saldo anterior + recebido − pago + ajustes. */
  saldoRealizado: Centavos;
  itens: ItemDoMes[];
}

export interface Projecao {
  meses: MesProjetado[];
  /** RM43: itens ainda previstos em meses que já passaram. */
  previstosEmMesesPassados: ItemDoMes[];
}
