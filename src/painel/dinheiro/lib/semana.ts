import type { ItemDoMes, Mes, MesProjetado } from "@/painel/dinheiro/motor";
import { diaDaSemana } from "./formato";

/**
 * "Esta semana" no Início (tela inicial, item 5): o que pede uma ação, em ordem, até `limite` linhas.
 * 1. Atrasados: previstos em meses que já passaram (RM43). No cartão, uma linha por fatura (RM50).
 * 2. O que vence nos próximos 7 dias, contando hoje: contas fixas pelo dia de vencimento e faturas pelo
 *    vencimento do cartão, em ordem de dia.
 * 3. Se sobrar espaço, os outros previstos do mês atual, do maior valor para o menor.
 * Puro: recebe hoje ("AAAA-MM-DD", já em São Paulo) e os meses já calculados pelo motor.
 */
export type MotivoDaLinha = "atrasado" | "vence" | "mes";

export type LinhaDaSemana =
  | { tipo: "item"; item: ItemDoMes; motivo: MotivoDaLinha; vence?: string }
  | { tipo: "fatura"; cartaoId: string; mes: Mes; valor: number; motivo: MotivoDaLinha; vence?: string };

export type EntradaSemana = {
  hoje: string;
  meses: MesProjetado[];
  /** Dia de vencimento de cada conta fixa, pelo id do molde. */
  diaDoRecorrente: Map<string, number>;
  /** Dia de vencimento da fatura de cada cartão. */
  diaDoCartao: Map<string, number>;
  limite?: number;
};

export type EstaSemana = {
  linhas: LinhaDaSemana[];
  /** Atrasados que não couberam na lista, e o mês mais antigo com atrasado (para o link). */
  atrasadosFora: number;
  mesAtrasado?: Mes;
  /** Há atrasado ou algo que vence nos próximos 7 dias. */
  temAcao: boolean;
  /** Previstos que o mês atual ainda tem, cada fatura aberta contando como um ("Ver tudo de <mês> (N)"). */
  abertosNoMes: number;
};

/** O dia do mês, sem passar do último dia (vencimento no dia 31 em novembro cai no dia 30). */
function dataNoMes(mes: Mes, dia: number): string {
  const [ano, m] = mes.split("-").map(Number);
  const ultimo = new Date(Date.UTC(ano, m, 0)).getUTCDate();
  return `${mes}-${String(Math.min(dia, ultimo)).padStart(2, "0")}`;
}

/** Datas em UTC, só para contar dias. */
function somarDias(data: string, dias: number): string {
  const d = new Date(`${data}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + dias);
  return d.toISOString().slice(0, 10);
}

/** "vence hoje", "vence amanhã", "vence sexta". O dia por extenso, para o leitor de tela não ler "sex". */
export function rotuloDoVencimento(data: string, hoje: string): string {
  if (data === hoje) return "vence hoje";
  if (data === somarDias(hoje, 1)) return "vence amanhã";
  return `vence ${diaDaSemana(data)}`;
}

const aPagar = (i: ItemDoMes) => (i.grupo === "fixa" || i.grupo === "debito") && !i.realizado && !i.jaNoSaldoInicial;
const valorDa = (l: LinhaDaSemana) => (l.tipo === "item" ? l.item.valor : l.valor);
const mesDa = (l: LinhaDaSemana) => (l.tipo === "item" ? l.item.mes : l.mes);
const faturaAberta = (f: { situacao: string; total: number }) => f.situacao !== "paga" && f.total > 0;

export function montarEstaSemana({ hoje, meses, diaDoRecorrente, diaDoCartao, limite = 5 }: EntradaSemana): EstaSemana {
  const mesAtual = hoje.slice(0, 7);
  const fim = somarDias(hoje, 6);

  // 1. Atrasados, do mês mais antigo para o mais novo; no mesmo mês, do maior valor para o menor.
  const atrasados = meses
    .filter((m) => m.tempo === "passado")
    .flatMap((m) =>
      [
        ...m.itens
          .filter((i) => i.grupo !== "cartao" && i.grupo !== "ajuste" && !i.realizado && !i.jaNoSaldoInicial)
          .map((item): LinhaDaSemana => ({ tipo: "item", item, motivo: "atrasado" })),
        ...m.faturas.filter(faturaAberta).map((f): LinhaDaSemana => ({ tipo: "fatura", cartaoId: f.cartaoId, mes: m.mes, valor: f.total, motivo: "atrasado" })),
      ].sort((a, b) => valorDa(b) - valorDa(a)),
    );

  // 2. Vence nos próximos 7 dias: o mês atual e, se a semana vira o mês, o seguinte.
  const vencem: LinhaDaSemana[] = [];
  for (const m of meses) {
    if (m.mes !== mesAtual && m.mes !== fim.slice(0, 7)) continue;
    const naSemana = (dia: number | undefined) => {
      const data = dia ? dataNoMes(m.mes, dia) : undefined;
      return data && data >= hoje && data <= fim ? data : undefined;
    };
    for (const item of m.itens) {
      const vence = aPagar(item) && item.origem === "recorrente" ? naSemana(diaDoRecorrente.get(item.origemId)) : undefined;
      if (vence) vencem.push({ tipo: "item", item, motivo: "vence", vence });
    }
    for (const f of m.faturas) {
      const vence = faturaAberta(f) ? naSemana(diaDoCartao.get(f.cartaoId)) : undefined;
      if (vence) vencem.push({ tipo: "fatura", cartaoId: f.cartaoId, mes: m.mes, valor: f.total, motivo: "vence", vence });
    }
  }
  vencem.sort((a, b) => a.vence!.localeCompare(b.vence!) || valorDa(b) - valorDa(a));

  // 3. Os outros previstos do mês atual.
  const atual = meses.find((m) => m.mes === mesAtual);
  const doMes: LinhaDaSemana[] = atual
    ? [
        ...atual.itens.filter(aPagar).map((item): LinhaDaSemana => ({ tipo: "item", item, motivo: "mes" })),
        ...atual.faturas.filter(faturaAberta).map((f): LinhaDaSemana => ({ tipo: "fatura", cartaoId: f.cartaoId, mes: mesAtual, valor: f.total, motivo: "mes" })),
      ].sort((a, b) => valorDa(b) - valorDa(a))
    : [];

  const chave = (l: LinhaDaSemana) => (l.tipo === "item" ? `${l.item.id}@${l.item.mes}` : `fatura:${l.cartaoId}@${l.mes}`);
  const vistas = new Set<string>();
  const linhas: LinhaDaSemana[] = [];
  for (const l of [...atrasados, ...vencem, ...doMes]) {
    if (linhas.length >= limite) break;
    if (vistas.has(chave(l))) continue;
    vistas.add(chave(l));
    linhas.push(l);
  }

  return {
    linhas,
    atrasadosFora: atrasados.length - linhas.filter((l) => l.motivo === "atrasado").length,
    mesAtrasado: atrasados.length ? atrasados.map(mesDa).sort()[0] : undefined,
    temAcao: atrasados.length + vencem.length > 0,
    abertosNoMes: doMes.length,
  };
}
