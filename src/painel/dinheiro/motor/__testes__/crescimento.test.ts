import { describe, expect, it } from "vitest";
import { aportesPlanejados, cdiAnualDoDiario, simularCrescimento, taxaMensal } from "@/painel/dinheiro/motor/crescimento";
import type { ItemDoMes, MesProjetado, ProvisaoDoMes } from "@/painel/dinheiro/motor";
import { reais } from "./ajuda";

const item = (mudancas: Partial<ItemDoMes>): ItemDoMes => ({
  id: "i",
  origem: "recorrente",
  origemId: "r",
  mes: "2026-12",
  grupo: "fixa",
  descricao: "Aporte",
  valor: reais(500),
  realizado: false,
  estorno: false,
  jaNoSaldoInicial: false,
  categoriaId: "inv",
  ...mudancas,
});

const mes = (m: string, itens: ItemDoMes[], provisoes: ProvisaoDoMes[] = []) => ({ mes: m, itens, provisoes }) as unknown as MesProjetado;

describe("aportes planejados", () => {
  it("pega as despesas da categoria Investimento ainda não pagas, do mês atual em diante", () => {
    const meses = [
      mes("2026-11", [item({ mes: "2026-11" })]),
      mes("2026-12", [item({}), item({ realizado: true, valor: reais(300) }), item({ categoriaId: "mercado", valor: reais(80) })]),
      mes("2027-01", [item({ mes: "2027-01", grupo: "cartao", valor: reais(200) })]),
    ];
    const aportes = aportesPlanejados(meses, "inv", "2026-12");
    expect(aportes.map((a) => [a.mes, a.valor])).toEqual([
      ["2026-12", reais(500)],
      ["2027-01", reais(200)],
    ]);
  });

  it("conta o que resta das reservas da categoria e tira os resgates planejados", () => {
    const reserva = { provisaoId: "p", nome: "Reserva", categoriaId: "inv", encerrada: false, restante: reais(250) } as ProvisaoDoMes;
    const resgate = item({ grupo: "receita", tipoReceita: "resgate", categoriaId: undefined, valor: reais(1000), descricao: "Resgate" });
    const [dezembro] = aportesPlanejados([mes("2026-12", [item({}), resgate], [reserva])], "inv", "2026-12");
    expect(dezembro.valor).toBe(reais(500 + 250 - 1000));
    expect(dezembro.itens.map((i) => i.descricao)).toEqual(["Aporte", "Resgate", "Reserva"]);
  });

  it("sem a categoria, só os resgates contam", () => {
    expect(aportesPlanejados([mes("2026-12", [item({})])], null, "2026-12")).toEqual([]);
  });
});

describe("taxas", () => {
  it("100% do CDI rende o CDI anual em 12 meses", () => {
    expect(Math.pow(1 + taxaMensal(0.12, 1), 12) - 1).toBeCloseTo(0.12, 6);
  });

  it("um percentual maior rende mais", () => {
    expect(taxaMensal(0.12, 1.1)).toBeGreaterThan(taxaMensal(0.12, 1));
  });

  it("converte o CDI diário do Banco Central em anual", () => {
    expect(cdiAnualDoDiario(0.055131)).toBeCloseTo(0.149, 3);
  });
});

describe("simular o crescimento", () => {
  const base = { mesAtual: "2026-12", fracaoDoMesAtual: 1 };

  it("sem rendimento, soma o que tem e os aportes", () => {
    const pontos = simularCrescimento({
      ...base,
      inicio: { rendeCdi: reais(1000), parado: reais(500) },
      aportes: [{ mes: "2027-01", valor: reais(300), itens: [] }],
      meses: 3,
      taxaMensal: 0,
    });
    expect(pontos.map((p) => [p.mes, p.valor, p.aportado])).toEqual([
      ["2026-12", reais(1500), reais(1500)],
      ["2027-01", reais(1800), reais(1800)],
      ["2027-02", reais(1800), reais(1800)],
    ]);
  });

  it("rende só a parte no CDI, e o aporte começa a render no mês seguinte", () => {
    const pontos = simularCrescimento({
      ...base,
      inicio: { rendeCdi: reais(1000), parado: reais(1000) },
      aportes: [{ mes: "2026-12", valor: reais(1000), itens: [] }],
      meses: 2,
      taxaMensal: 0.01,
    });
    expect(pontos[0].valor).toBe(reais(1010 + 1000 + 1000));
    expect(pontos[1].valor).toBe(reais(2010 * 1.01 + 1000));
  });

  it("no mês atual, rende só a fração que falta", () => {
    const [dezembro] = simularCrescimento({ ...base, fracaoDoMesAtual: 0.5, inicio: { rendeCdi: reais(1000), parado: 0 }, aportes: [], meses: 1, taxaMensal: 0.01 });
    expect(dezembro.valor).toBe(Math.round(reais(1000) * Math.sqrt(1.01)));
  });

  it("o resgate sai do CDI, depois dos dólares, e nunca deixa negativo", () => {
    const pontos = simularCrescimento({
      ...base,
      inicio: { rendeCdi: reais(100), parado: reais(100) },
      aportes: [
        { mes: "2026-12", valor: reais(-150), itens: [] },
        { mes: "2027-01", valor: reais(-500), itens: [] },
      ],
      meses: 2,
      taxaMensal: 0,
    });
    expect(pontos.map((p) => [p.valor, p.aportado])).toEqual([
      [reais(50), reais(50)],
      [0, 0],
    ]);
  });

  it("o aporte extra entra a partir do próximo mês", () => {
    const pontos = simularCrescimento({ ...base, inicio: { rendeCdi: 0, parado: 0 }, aportes: [], meses: 3, taxaMensal: 0, extraMensal: reais(100) });
    expect(pontos.map((p) => p.valor)).toEqual([0, reais(100), reais(200)]);
  });
});
