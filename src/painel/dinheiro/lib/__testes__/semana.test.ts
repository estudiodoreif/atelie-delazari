import { describe, expect, it } from "vitest";
import type { FaturaDoMes, ItemDoMes, MesProjetado } from "@/painel/dinheiro/motor";
import { montarEstaSemana, rotuloDoVencimento, type LinhaDaSemana } from "../semana";

function item(mes: string, id: string, valor: number, extra: Partial<ItemDoMes> = {}): ItemDoMes {
  return { id, origem: "lancamento", origemId: id, mes, grupo: "debito", descricao: id, valor, realizado: false, estorno: false, jaNoSaldoInicial: false, ...extra };
}

const fixa = (mes: string, id: string, valor: number, extra: Partial<ItemDoMes> = {}) =>
  item(mes, `${id}:${mes}`, valor, { origem: "recorrente", origemId: id, grupo: "fixa", descricao: id, ...extra });

function mes(m: string, tempo: MesProjetado["tempo"], itens: ItemDoMes[], faturas: FaturaDoMes[] = []): MesProjetado {
  return {
    mes: m,
    tempo,
    saldoAnterior: 0,
    receitas: { total: 0, porTipo: {} as MesProjetado["receitas"]["porTipo"] },
    fixas: 0,
    debito: 0,
    faturas,
    totalFaturas: 0,
    provisoes: [],
    totalProvisoes: 0,
    ajustes: 0,
    saldoFinal: 0,
    saldoRealizado: 0,
    itens,
  };
}

const nomes = (linhas: LinhaDaSemana[]) => linhas.map((l) => (l.tipo === "item" ? `${l.motivo}:${l.item.descricao}` : `${l.motivo}:fatura ${l.cartaoId}`));

describe("Esta semana no Início (tela inicial, item 5)", () => {
  const diaDoRecorrente = new Map([
    ["aluguel", 9],
    ["luz", 20],
    ["internet", 2],
  ]);
  const diaDoCartao = new Map([["nubank", 12]]);

  it("atrasados primeiro, depois o que vence em 7 dias por dia, depois o resto do mês por valor", () => {
    const meses = [
      mes("2026-09", "passado", [item("2026-09", "farmácia", 4000), item("2026-09", "mercado set", 9000, { grupo: "cartao", cartaoId: "nubank" })], [
        { cartaoId: "nubank", total: 9000, situacao: "aberta" },
      ]),
      mes("2026-10", "atual", [
        fixa("2026-10", "aluguel", 200000),
        fixa("2026-10", "luz", 15000),
        item("2026-10", "academia", 12000),
        item("2026-10", "pago", 99999, { realizado: true }),
        item("2026-10", "compra no cartão", 5000, { grupo: "cartao", cartaoId: "nubank" }),
      ], [{ cartaoId: "nubank", total: 5000, situacao: "aberta" }]),
      mes("2026-11", "futuro", [fixa("2026-11", "aluguel", 200000)]),
    ];
    const semana = montarEstaSemana({ hoje: "2026-10-07", meses, diaDoRecorrente, diaDoCartao });

    // Atrasados: a fatura de setembro é uma linha só (RM50), do maior valor para o menor.
    // Vence: aluguel no dia 9 e fatura no dia 12; a luz (dia 20) fica para o resto do mês.
    expect(nomes(semana.linhas)).toEqual(["atrasado:fatura nubank", "atrasado:farmácia", "vence:aluguel", "vence:fatura nubank", "mes:luz"]);
    expect(semana.linhas[2].vence).toBe("2026-10-09");
    expect(semana.temAcao).toBe(true);
    expect(semana.atrasadosFora).toBe(0);
    expect(semana.mesAtrasado).toBe("2026-09");
    // Abertos em outubro: aluguel, luz, academia e a fatura (o pago e a compra do cartão não contam).
    expect(semana.abertosNoMes).toBe(4);
  });

  it("a semana pode virar o mês, e o dia 31 cai no último dia de um mês curto", () => {
    const meses = [
      mes("2026-10", "atual", []),
      mes("2026-11", "futuro", [fixa("2026-11", "internet", 10000), fixa("2026-11", "aluguel", 200000)]),
    ];
    const semana = montarEstaSemana({ hoje: "2026-10-28", meses, diaDoRecorrente, diaDoCartao });
    expect(nomes(semana.linhas)).toEqual(["vence:internet"]);
    expect(semana.linhas[0].vence).toBe("2026-11-02");

    const curto = montarEstaSemana({
      hoje: "2026-11-27",
      meses: [mes("2026-11", "atual", [fixa("2026-11", "condomínio", 50000)])],
      diaDoRecorrente: new Map([["condomínio", 31]]),
      diaDoCartao,
    });
    expect(curto.linhas[0].vence).toBe("2026-11-30");
  });

  it("deixa de fora o que já foi pago, o que estava no saldo inicial e as compras do cartão uma a uma", () => {
    const meses = [
      mes("2026-10", "atual", [
        fixa("2026-10", "aluguel", 200000, { realizado: true }),
        fixa("2026-10", "luz", 15000, { jaNoSaldoInicial: true }),
        item("2026-10", "no cartão", 5000, { grupo: "cartao", cartaoId: "nubank" }),
      ], [{ cartaoId: "nubank", total: 5000, situacao: "paga" }]),
    ];
    const semana = montarEstaSemana({ hoje: "2026-10-07", meses, diaDoRecorrente, diaDoCartao });
    expect(semana.linhas).toEqual([]);
    expect(semana.temAcao).toBe(false);
    expect(semana.abertosNoMes).toBe(0);
  });

  it("sem atrasado e sem vencimento na semana, mostra o resto do mês; atrasados demais contam os que ficaram fora", () => {
    const resto = montarEstaSemana({
      hoje: "2026-10-07",
      meses: [mes("2026-10", "atual", [fixa("2026-10", "luz", 15000), item("2026-10", "academia", 12000)])],
      diaDoRecorrente,
      diaDoCartao,
    });
    expect(resto.temAcao).toBe(false);
    expect(nomes(resto.linhas)).toEqual(["mes:luz", "mes:academia"]);

    const passados = Array.from({ length: 7 }, (_, n) => item("2026-08", `conta ${n + 1}`, 1000 * (n + 1)));
    const muitos = montarEstaSemana({
      hoje: "2026-10-07",
      meses: [mes("2026-08", "passado", passados), mes("2026-09", "passado", [item("2026-09", "setembro", 500)]), mes("2026-10", "atual", [])],
      diaDoRecorrente,
      diaDoCartao,
    });
    expect(muitos.linhas).toHaveLength(5);
    expect(muitos.linhas.every((l) => l.motivo === "atrasado")).toBe(true);
    expect(muitos.atrasadosFora).toBe(3);
    expect(muitos.mesAtrasado).toBe("2026-08");
  });

  it("rótulo do vencimento por extenso", () => {
    expect(rotuloDoVencimento("2026-10-07", "2026-10-07")).toBe("vence hoje");
    expect(rotuloDoVencimento("2026-10-08", "2026-10-07")).toBe("vence amanhã");
    expect(rotuloDoVencimento("2026-10-09", "2026-10-07")).toBe("vence sexta");
  });
});
