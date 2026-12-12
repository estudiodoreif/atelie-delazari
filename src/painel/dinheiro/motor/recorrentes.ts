import type { Centavos } from "./dinheiro";
import { ErroDadosMotor } from "./erros";
import { compararMeses, mesNoIntervalo, somarMeses, type Mes } from "./mes";
import type { ExcecaoRecorrente, FormaPagamento, Recorrente, SituacaoDespesa, SituacaoReceita } from "./tipos";

export interface Ocorrencia {
  mes: Mes;
  valor: Centavos;
  situacao: SituacaoDespesa | SituacaoReceita;
  jaNoSaldoInicial: boolean;
}

function situacaoRealizada(recorrente: Recorrente): SituacaoDespesa | SituacaoReceita {
  return recorrente.natureza === "receita" ? "recebida" : "paga";
}

/**
 * Expande o molde nos meses pedidos (RM17), aplicando as exceções (RM18).
 * Ocorrências realizadas fora do intervalo do molde continuam valendo (RM21).
 */
export function expandirRecorrente(recorrente: Recorrente, meses: Mes[]): Ocorrencia[] {
  const excecoes = new Map(recorrente.excecoes.map((e) => [e.mes, e]));
  const realizada = situacaoRealizada(recorrente);
  const ocorrencias: Ocorrencia[] = [];
  for (const mes of meses) {
    const excecao = excecoes.get(mes);
    const dentro = mesNoIntervalo(mes, recorrente.mesInicio, recorrente.mesFim);
    const realizadaForaDoIntervalo = !dentro && excecao?.situacao === realizada;
    if (!dentro && !realizadaForaDoIntervalo) continue;
    if (excecao?.removida) continue;
    ocorrencias.push({
      mes,
      valor: excecao?.valor ?? recorrente.valor,
      situacao: excecao?.situacao ?? "prevista",
      jaNoSaldoInicial: excecao?.jaNoSaldoInicial ?? false,
    });
  }
  return ocorrencias;
}

function comExcecao(recorrente: Recorrente, mes: Mes, mudanca: Omit<ExcecaoRecorrente, "mes">): Recorrente {
  const atual = recorrente.excecoes.find((e) => e.mes === mes);
  const outras = recorrente.excecoes.filter((e) => e.mes !== mes);
  return { ...recorrente, excecoes: [...outras, { ...atual, ...mudanca, mes }] };
}

/** "Só este mês" (RM18). */
export function mudarSoEsteMes(recorrente: Recorrente, mes: Mes, valor: Centavos): Recorrente {
  return comExcecao(recorrente, mes, { valor });
}

/**
 * Marca uma ocorrência como paga ou recebida e congela o valor dela,
 * para que mudanças futuras no molde não a alterem (RM20).
 */
export function marcarOcorrencia(recorrente: Recorrente, mes: Mes, situacao: SituacaoDespesa | SituacaoReceita): Recorrente {
  const [ocorrencia] = expandirRecorrente(recorrente, [mes]);
  if (!ocorrencia) throw new ErroDadosMotor(`O recorrente "${recorrente.descricao}" não tem ocorrência em ${mes}.`);
  return comExcecao(recorrente, mes, { situacao, valor: ocorrencia.valor });
}

export interface MudancaDesteMesEmDiante {
  valor?: Centavos;
  forma?: FormaPagamento;
  descricao?: string;
}

/**
 * "Deste mês em diante" (RM19): encerra o molde no mês anterior e cria um novo a partir de `mes`.
 * As exceções de `mes` em diante passam para o novo molde. As realizadas mantêm o valor congelado (RM20).
 * Se a mudança vale desde o início do molde, não há o que encerrar: devolve só o molde alterado.
 */
export function mudarDesteMesEmDiante(
  recorrente: Recorrente,
  mes: Mes,
  mudanca: MudancaDesteMesEmDiante,
  novoId: string,
): Recorrente[] {
  if (compararMeses(mes, recorrente.mesInicio) <= 0) {
    return [aplicarMudanca(recorrente, mudanca)];
  }
  const antes = recorrente.excecoes.filter((e) => compararMeses(e.mes, mes) < 0);
  const depois = recorrente.excecoes.filter((e) => compararMeses(e.mes, mes) >= 0);
  const antigo: Recorrente = { ...recorrente, mesFim: somarMeses(mes, -1), excecoes: antes };
  const novo = aplicarMudanca({ ...recorrente, id: novoId, mesInicio: mes, excecoes: depois }, mudanca);
  return [antigo, novo];
}

function aplicarMudanca(recorrente: Recorrente, mudanca: MudancaDesteMesEmDiante): Recorrente {
  const base = {
    ...recorrente,
    valor: mudanca.valor ?? recorrente.valor,
    descricao: mudanca.descricao ?? recorrente.descricao,
  };
  if (mudanca.forma && base.natureza === "despesa") return { ...base, forma: mudanca.forma };
  return base;
}

/** Encerrar a partir de `mes` (RM21): as previstas somem, as realizadas continuam. */
export function encerrarRecorrente(recorrente: Recorrente, mes: Mes): Recorrente {
  return { ...recorrente, mesFim: somarMeses(mes, -1) };
}
