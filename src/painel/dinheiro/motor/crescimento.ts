import type { Centavos } from "./dinheiro";
import { compararMeses, somarMeses, type Mes } from "./mes";
import type { MesProjetado } from "./tipos";

// Crescimento simulado dos investimentos (03/12/2026): quanto a carteira pode valer mês a mês, se o que está
// planejado nos meses (a "planilha") for investido e o CDI ficar onde está hoje. Puro como o resto do motor: a carteira,
// os meses projetados e as premissas chegam de fora.
//
// O que conta como aporte planejado: despesas da categoria Investimento ainda não pagas, do mês atual em diante (uma
// conta fixa "Aporte", uma aplicação lançada para o mês que vem), mais o que resta das reservas (provisões) da mesma
// categoria. Receitas do tipo resgate ainda não recebidas tiram da carteira. O que já foi pago fica de fora: já está
// na carteira, ou em "Já lançados na conta" para levar a um investimento.
//
// A conta: a parte no CDI rende, a cada mês, (1 + CDI diário × percentual) elevado a 21 dias úteis; no mês atual, só a
// fração que falta do mês. Os aportes entram no fim de cada mês e passam a render no seguinte (para não prometer
// demais). Os dólares ficam parados: o app não adivinha o câmbio. É uma simulação, não uma previsão nem conselho.

/** Dias úteis num mês e num ano, como o mercado conta o CDI. */
const DIAS_UTEIS_NO_MES = 21;
const DIAS_UTEIS_NO_ANO = 252;

export interface AporteDoMes {
  mes: Mes;
  /** Positivo: entra na carteira; negativo: resgate planejado. */
  valor: Centavos;
  /** O que compõe o valor, para mostrar de onde veio. */
  itens: { descricao: string; valor: Centavos }[];
}

/** Os aportes (e resgates) planejados de `mesAtual` em diante, mês a mês. Meses sem nada ficam de fora. */
export function aportesPlanejados(meses: MesProjetado[], categoriaInvestimento: string | null, mesAtual: Mes): AporteDoMes[] {
  const resultado: AporteDoMes[] = [];
  for (const m of meses) {
    if (compararMeses(m.mes, mesAtual) < 0) continue;
    const itens: AporteDoMes["itens"] = [];
    for (const i of m.itens) {
      if (i.jaNoSaldoInicial || i.realizado) continue;
      const despesa = i.grupo === "fixa" || i.grupo === "debito" || i.grupo === "cartao";
      if (despesa && categoriaInvestimento && i.categoriaId === categoriaInvestimento) itens.push({ descricao: i.descricao, valor: i.valor });
      else if (i.grupo === "receita" && i.tipoReceita === "resgate") itens.push({ descricao: i.descricao, valor: -i.valor });
    }
    if (categoriaInvestimento) {
      for (const p of m.provisoes) {
        if (p.categoriaId === categoriaInvestimento && !p.encerrada && p.restante > 0) itens.push({ descricao: p.nome, valor: p.restante });
      }
    }
    if (itens.length) resultado.push({ mes: m.mes, valor: itens.reduce((s, i) => s + i.valor, 0), itens });
  }
  return resultado;
}

/** O CDI ao ano a partir da taxa diária do Banco Central (em % ao dia). */
export function cdiAnualDoDiario(diarioEmPorcento: number): number {
  return Math.pow(1 + diarioEmPorcento / 100, DIAS_UTEIS_NO_ANO) - 1;
}

/** Quanto rende num mês uma aplicação a `percentual` do CDI (1,02 = 102%) com o CDI a `cdiAnual` (0,149 = 14,9%). */
export function taxaMensal(cdiAnual: number, percentual: number): number {
  const diaria = Math.pow(1 + cdiAnual, 1 / DIAS_UTEIS_NO_ANO) - 1;
  return Math.pow(1 + diaria * percentual, DIAS_UTEIS_NO_MES) - 1;
}

export interface EntradaDoCrescimento {
  /** O valor de hoje: a parte que rende pelo CDI e a que fica parada (dólares). */
  inicio: { rendeCdi: Centavos; parado: Centavos };
  aportes: AporteDoMes[];
  mesAtual: Mes;
  /** Quantos meses, contando o atual. */
  meses: number;
  /** Rendimento ao mês da parte no CDI (ver taxaMensal). */
  taxaMensal: number;
  /** A fração do mês atual que ainda falta (0 a 1). */
  fracaoDoMesAtual: number;
  /** Um aporte a mais em cada mês, a partir do próximo ("e se eu investir mais X?"). */
  extraMensal?: Centavos;
}

export interface PontoDoCrescimento {
  mes: Mes;
  /** O valor simulado no fim do mês. */
  valor: Centavos;
  /** O que você tem hoje mais tudo o que entrou (menos o que saiu) até o fim do mês. A diferença para `valor` é o que rendeu. */
  aportado: Centavos;
  /** O que entrou (ou saiu, se negativo) no mês. */
  aporte: Centavos;
}

export function simularCrescimento(e: EntradaDoCrescimento): PontoDoCrescimento[] {
  const porMes = new Map(e.aportes.map((a) => [a.mes, a.valor]));
  let cdi = Math.max(0, e.inicio.rendeCdi);
  let parado = Math.max(0, e.inicio.parado);
  let aportado = cdi + parado;
  const pontos: PontoDoCrescimento[] = [];
  for (let k = 0; k < e.meses; k++) {
    const mes = somarMeses(e.mesAtual, k);
    const fracao = k === 0 ? Math.min(1, Math.max(0, e.fracaoDoMesAtual)) : 1;
    cdi *= Math.pow(1 + e.taxaMensal, fracao);
    const aporte = (porMes.get(mes) ?? 0) + (k > 0 ? (e.extraMensal ?? 0) : 0);
    if (aporte >= 0) {
      cdi += aporte;
    } else {
      // Resgate: sai primeiro do que rende pelo CDI, depois dos dólares; nunca abaixo de zero.
      let falta = -aporte;
      const doCdi = Math.min(cdi, falta);
      cdi -= doCdi;
      falta -= doCdi;
      parado -= Math.min(parado, falta);
    }
    aportado = Math.max(0, aportado + aporte);
    pontos.push({ mes, valor: Math.round(cdi + parado), aportado: Math.round(aportado), aporte });
  }
  return pontos;
}
