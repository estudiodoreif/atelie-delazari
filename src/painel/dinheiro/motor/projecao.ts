import { somar, validarCentavos, type Centavos } from "./dinheiro";
import { ErroDadosMotor } from "./erros";
import { compararMeses, intervaloDeMeses, mesNoIntervalo, validarMes, type Mes } from "./mes";
import { expandirRecorrente } from "./recorrentes";
import type {
  DadosMotor,
  FaturaDoMes,
  FormaPagamento,
  Grupo,
  ItemDoMes,
  LigacaoProvisao,
  MesProjetado,
  OpcoesProjecao,
  Projecao,
  ProvisaoDoMes,
  TipoReceita,
} from "./tipos";

const QUANTIDADE_PADRAO = 13;

function grupoDaForma(forma: FormaPagamento): { grupo: Grupo; cartaoId?: string } {
  return forma.tipo === "cartao" ? { grupo: "cartao", cartaoId: forma.cartaoId } : { grupo: forma.tipo };
}

/**
 * Junta todas as fontes de dados numa lista única de itens, cada um no mês em que conta.
 * Itens de qualquer mês entram aqui; o filtro por intervalo vem depois.
 */
function normalizarItens(dados: DadosMotor, meses: Mes[]): ItemDoMes[] {
  const itens: ItemDoMes[] = [];

  for (const l of dados.lancamentos) {
    itens.push({
      id: l.id,
      origem: "lancamento",
      origemId: l.id,
      mes: l.mes,
      ...grupoDaForma(l.forma),
      descricao: l.descricao,
      valor: l.valor,
      realizado: l.situacao === "paga",
      estorno: l.estorno ?? false,
      provisao: l.provisao,
      categoriaId: l.categoriaId,
      jaNoSaldoInicial: l.jaNoSaldoInicial ?? false,
      ordem: l.ordem,
    });
  }

  for (const compra of dados.comprasParceladas) {
    for (const p of compra.parcelas) {
      itens.push({
        id: `${compra.id}#${p.numero}`,
        origem: "parcela",
        origemId: compra.id,
        mes: p.mes,
        grupo: "cartao",
        cartaoId: compra.cartaoId,
        descricao: compra.descricao,
        valor: p.valor,
        realizado: p.situacao === "paga",
        estorno: false,
        parcela: { numero: p.numero, total: p.total },
        provisao: p.provisao,
        categoriaId: compra.categoriaId,
        jaNoSaldoInicial: p.jaNoSaldoInicial ?? false,
        ordem: p.ordem,
      });
    }
  }

  for (const r of dados.recorrentes) {
    for (const o of expandirRecorrente(r, meses)) {
      const base = {
        id: `${r.id}@${o.mes}`,
        origem: "recorrente" as const,
        origemId: r.id,
        mes: o.mes,
        descricao: r.descricao,
        valor: o.valor,
        realizado: o.situacao !== "prevista",
        estorno: false,
        categoriaId: r.categoriaId,
        jaNoSaldoInicial: o.jaNoSaldoInicial,
      };
      if (r.natureza === "despesa") itens.push({ ...base, ...grupoDaForma(r.forma) });
      else itens.push({ ...base, grupo: "receita", tipoReceita: r.tipoReceita });
    }
  }

  for (const r of dados.receitas) {
    itens.push({
      id: r.id,
      origem: "receita",
      origemId: r.id,
      mes: r.mes,
      grupo: "receita",
      tipoReceita: r.tipo,
      descricao: r.descricao ?? "",
      valor: r.valor,
      realizado: r.situacao === "recebida",
      estorno: false,
      jaNoSaldoInicial: false,
    });
  }

  for (const r of dados.recebimentosPJ) {
    itens.push({
      id: r.id,
      origem: "recebimentoPJ",
      origemId: r.id,
      mes: r.mes,
      grupo: "receita",
      tipoReceita: "pj",
      descricao: r.descricao,
      valor: r.valor,
      realizado: r.situacao === "recebida",
      estorno: false,
      jaNoSaldoInicial: false,
    });
  }

  for (const a of dados.ajustes) {
    if (!a.motivo.trim()) throw new ErroDadosMotor(`O ajuste ${a.id} precisa de motivo (RM36).`);
    itens.push({
      id: a.id,
      origem: "ajuste",
      origemId: a.id,
      mes: a.mes,
      grupo: "ajuste",
      descricao: a.motivo,
      valor: a.valor,
      realizado: true,
      estorno: false,
      jaNoSaldoInicial: false,
    });
  }

  return itens;
}

function validarItens(itens: ItemDoMes[], mesInicio: Mes): void {
  for (const item of itens) {
    validarMes(item.mes, `mês de "${item.descricao}"`);
    validarCentavos(item.valor, `valor de "${item.descricao}"`);
    if (compararMeses(item.mes, mesInicio) < 0) {
      throw new ErroDadosMotor(`"${item.descricao}" está em ${item.mes}, antes do mês de início ${mesInicio}.`);
    }
    if (item.jaNoSaldoInicial && item.mes !== mesInicio) {
      throw new ErroDadosMotor(`"${item.descricao}" só pode estar "já no saldo inicial" no mês de início (RM45).`);
    }
  }
}

const chaveProvisao = (l: LigacaoProvisao) => `${l.provisaoId}@${l.mes}`;

/** Estimado, abatido, restante, excedente e sobra de cada provisão em cada mês (RM28 a RM32, RM38, RM41). */
function calcularProvisoes(dados: DadosMotor, meses: Mes[], itens: ItemDoMes[], mesAtual: Mes): Map<Mes, ProvisaoDoMes[]> {
  const estimados = new Map<string, { mes: Mes; encerrada: boolean; base: Omit<ProvisaoDoMes, "abatido" | "restante" | "excedente" | "sobra" | "encerrada"> }>();
  for (const p of dados.provisoes) {
    validarCentavos(p.estimado, `estimado da provisão "${p.nome}"`);
    const excecoes = new Map(p.excecoes.map((e) => [e.mes, e]));
    for (const mes of meses) {
      if (!mesNoIntervalo(mes, p.mesInicio, p.mesFim)) continue;
      const excecao = excecoes.get(mes);
      if (excecao?.removida) continue;
      estimados.set(chaveProvisao({ provisaoId: p.id, mes }), {
        mes,
        encerrada: excecao?.encerrada ?? false,
        base: { provisaoId: p.id, nome: p.nome, categoriaId: p.categoriaId, forma: p.forma, estimado: excecao?.estimado ?? p.estimado },
      });
    }
  }

  // O abatido soma todo gasto ligado, de qualquer mês (RM39). Estorno ligado entra negativo (RM41).
  const abatidos = new Map<string, Centavos[]>();
  for (const item of itens) {
    if (!item.provisao || item.jaNoSaldoInicial) continue;
    if (item.grupo === "receita" || item.grupo === "ajuste") continue;
    const chave = chaveProvisao(item.provisao);
    const provisaoExiste = dados.provisoes.some((p) => p.id === item.provisao!.provisaoId);
    if (!provisaoExiste) {
      throw new ErroDadosMotor(`"${item.descricao}" está ligado a uma provisão que não existe.`);
    }
    abatidos.set(chave, [...(abatidos.get(chave) ?? []), item.valor]);
  }

  const porMes = new Map<Mes, ProvisaoDoMes[]>();
  for (const [chave, { mes, encerrada, base }] of estimados) {
    const abatido = somar(abatidos.get(chave) ?? []);
    const livre = Math.max(0, base.estimado - abatido);
    // RM38: num mês passado a sobra zera. RM48: o mesmo vale para uma provisão encerrada.
    const semEfeito = encerrada || compararMeses(mes, mesAtual) < 0;
    const provisao: ProvisaoDoMes = {
      ...base,
      encerrada,
      abatido,
      restante: semEfeito ? 0 : livre,
      excedente: Math.max(0, abatido - base.estimado),
      sobra: semEfeito ? livre : 0,
    };
    porMes.set(mes, [...(porMes.get(mes) ?? []), provisao]);
  }
  return porMes;
}

function tempoDoMes(mes: Mes, mesAtual: Mes): MesProjetado["tempo"] {
  const c = compararMeses(mes, mesAtual);
  return c < 0 ? "passado" : c === 0 ? "atual" : "futuro";
}

/**
 * Calcula a projeção mês a mês (seção 1 das regras do motor):
 * saldo final = anterior + receitas − fixas − débitos − faturas − restante das provisões + ajustes.
 */
export function calcularProjecao(dados: DadosMotor, opcoes: OpcoesProjecao): Projecao {
  validarMes(dados.mesInicio, "mês de início");
  validarMes(opcoes.mesAtual, "mês atual");
  validarCentavos(dados.saldoInicial, "saldo inicial");
  const quantidade = opcoes.quantidadeMeses ?? QUANTIDADE_PADRAO;
  if (!Number.isInteger(quantidade) || quantidade < 1) {
    throw new ErroDadosMotor(`Quantidade de meses inválida: ${quantidade}.`);
  }

  const meses = intervaloDeMeses(dados.mesInicio, quantidade);
  const itens = normalizarItens(dados, meses);
  validarItens(itens, dados.mesInicio);
  const provisoes = calcularProvisoes(dados, meses, itens, opcoes.mesAtual);

  const itensPorMes = new Map<Mes, ItemDoMes[]>();
  for (const item of itens) itensPorMes.set(item.mes, [...(itensPorMes.get(item.mes) ?? []), item]);

  const resultado: MesProjetado[] = [];
  let saldoAnterior = dados.saldoInicial;

  for (const mes of meses) {
    const doMes = itensPorMes.get(mes) ?? [];
    const contam = doMes.filter((i) => !i.jaNoSaldoInicial);
    const total = (filtro: (i: ItemDoMes) => boolean) => somar(contam.filter(filtro).map((i) => i.valor));

    const porTipo = {} as Record<TipoReceita, Centavos>;
    for (const tipo of ["salario", "outras", "pj", "resgate"] as const) {
      porTipo[tipo] = total((i) => i.grupo === "receita" && i.tipoReceita === tipo);
    }
    const receitas = somar(Object.values(porTipo));
    const fixas = total((i) => i.grupo === "fixa");
    const debito = total((i) => i.grupo === "debito");

    const cartoes = [...new Set(contam.filter((i) => i.grupo === "cartao").map((i) => i.cartaoId!))];
    const faturas: FaturaDoMes[] = cartoes.map((cartaoId) => {
      const daFatura = contam.filter((i) => i.grupo === "cartao" && i.cartaoId === cartaoId);
      return {
        cartaoId,
        total: somar(daFatura.map((i) => i.valor)),
        situacao: daFatura.every((i) => i.realizado) ? "paga" : "aberta",
      };
    });
    const totalFaturas = somar(faturas.map((f) => f.total));

    const provisoesDoMes = provisoes.get(mes) ?? [];
    const totalProvisoes = somar(provisoesDoMes.map((p) => p.restante));
    const ajustes = total((i) => i.grupo === "ajuste");

    const saldoFinal = somar([saldoAnterior, receitas, -fixas, -debito, -totalFaturas, -totalProvisoes, ajustes]);

    const recebido = total((i) => i.grupo === "receita" && i.realizado);
    const pago = total((i) => (i.grupo === "fixa" || i.grupo === "debito" || i.grupo === "cartao") && i.realizado);
    const saldoRealizado = somar([saldoAnterior, recebido, -pago, ajustes]);

    resultado.push({
      mes,
      tempo: tempoDoMes(mes, opcoes.mesAtual),
      saldoAnterior,
      receitas: { total: receitas, porTipo },
      fixas,
      debito,
      faturas,
      totalFaturas,
      provisoes: provisoesDoMes,
      totalProvisoes,
      ajustes,
      saldoFinal,
      saldoRealizado,
      itens: doMes,
    });
    saldoAnterior = saldoFinal;
  }

  const previstosEmMesesPassados = resultado
    .filter((m) => m.tempo === "passado")
    .flatMap((m) => m.itens.filter((i) => !i.realizado && !i.jaNoSaldoInicial));

  return { meses: resultado, previstosEmMesesPassados };
}

/**
 * RM53: saldo anterior e final de cada mês como se as provisões não existissem ("Só o real" na Projeção). O que já foi
 * abatido continua no saldo, pelo próprio gasto; só o restante de cada provisão, do mês de início até o mês, volta.
 */
export function saldosSemProvisoes(projecao: Projecao): Map<Mes, { saldoAnterior: Centavos; saldoFinal: Centavos }> {
  const saldos = new Map<Mes, { saldoAnterior: Centavos; saldoFinal: Centavos }>();
  let reservado: Centavos = 0;
  for (const m of projecao.meses) {
    const saldoAnterior = somar([m.saldoAnterior, reservado]);
    reservado = somar([reservado, m.totalProvisoes]);
    saldos.set(m.mes, { saldoAnterior, saldoFinal: somar([m.saldoFinal, reservado]) });
  }
  return saldos;
}
