import type { Centavos } from "./dinheiro";
import { ErroDadosMotor } from "./erros";
import type { Mes } from "./mes";
import { gerarParcelas } from "./parcelas";
import { calcularProjecao } from "./projecao";
import type { CompraParcelada, DadosMotor, FormaPagamento, Lancamento, OpcoesProjecao, Projecao } from "./tipos";

/** Uma compra hipotética (M10). Com `parcelas` maior que 1, a forma precisa ser um cartão. */
export interface Simulacao {
  descricao: string;
  valor: Centavos;
  forma: FormaPagamento;
  /** Mês do gasto. Parcelada: mês da primeira fatura. */
  mes: Mes;
  parcelas?: number;
  categoriaId?: string;
}

export type ResultadoEfetivacao =
  | { tipo: "lancamento"; lancamento: Lancamento }
  | { tipo: "compraParcelada"; compra: CompraParcelada };

/**
 * O que a simulação vira ao ser efetivada (RM35). A mesma função monta a projeção "com a compra",
 * então a projeção real depois de efetivar é igual à que foi simulada.
 */
export function efetivarSimulacao(simulacao: Simulacao, id: string): ResultadoEfetivacao {
  const parcelas = simulacao.parcelas ?? 1;
  if (parcelas > 1) {
    if (simulacao.forma.tipo !== "cartao") {
      throw new ErroDadosMotor("Compra parcelada precisa de um cartão.");
    }
    return {
      tipo: "compraParcelada",
      compra: {
        id,
        descricao: simulacao.descricao,
        cartaoId: simulacao.forma.cartaoId,
        categoriaId: simulacao.categoriaId,
        parcelas: gerarParcelas({ valorTotal: simulacao.valor }, parcelas, simulacao.mes),
      },
    };
  }
  return {
    tipo: "lancamento",
    lancamento: {
      id,
      descricao: simulacao.descricao,
      valor: simulacao.valor,
      mes: simulacao.mes,
      forma: simulacao.forma,
      situacao: "prevista",
      categoriaId: simulacao.categoriaId,
    },
  };
}

export function aplicarEfetivacao(dados: DadosMotor, efetivacao: ResultadoEfetivacao): DadosMotor {
  return efetivacao.tipo === "lancamento"
    ? { ...dados, lancamentos: [...dados.lancamentos, efetivacao.lancamento] }
    : { ...dados, comprasParceladas: [...dados.comprasParceladas, efetivacao.compra] };
}

export interface ComparacaoMes {
  mes: Mes;
  saldoSem: Centavos;
  saldoCom: Centavos;
  diferenca: Centavos;
}

export interface ResultadoSimulacao {
  meses: ComparacaoMes[];
  /** Meses que ficam com saldo final negativo por causa do cenário. */
  mesesQueFicamNegativos: Mes[];
  /** A projeção com todos os gastos do cenário (para o livre para gastar com o cenário, RM52). */
  projecaoCom: Projecao;
}

/**
 * Compara a projeção sem e com o cenário: um gasto ou vários, todos juntos (RM33). Os dados reais não mudam.
 * Cada gasto entra como se tivesse sido efetivado, com as mesmas regras de cartão e parcelas (RM34, RM35).
 */
export function simular(dados: DadosMotor, simulacao: Simulacao | Simulacao[], opcoes: OpcoesProjecao): ResultadoSimulacao {
  const cenario = Array.isArray(simulacao) ? simulacao : [simulacao];
  const sem = calcularProjecao(dados, opcoes);
  const comOCenario = cenario.reduce((d, gasto, i) => aplicarEfetivacao(d, efetivarSimulacao(gasto, `simulacao-${i + 1}`)), dados);
  const com = calcularProjecao(comOCenario, opcoes);
  const meses = sem.meses.map((m, i) => ({
    mes: m.mes,
    saldoSem: m.saldoFinal,
    saldoCom: com.meses[i].saldoFinal,
    diferenca: com.meses[i].saldoFinal - m.saldoFinal,
  }));
  return {
    meses,
    mesesQueFicamNegativos: meses.filter((m) => m.saldoCom < 0 && m.saldoSem >= 0).map((m) => m.mes),
    projecaoCom: com,
  };
}
