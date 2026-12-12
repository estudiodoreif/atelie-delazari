import { describe, expect, it } from "vitest";
import { calcularProjecao, mesDaFatura } from "@/painel/dinheiro/motor";
import { CARTAO, dadosVazios, gasto, provisao, reais } from "./ajuda";

// RM47 a RM49 de docs/regras-do-motor.md.

describe("mês da fatura pela data da compra (RM49)", () => {
  it("CB23: cartão que fecha dia 9 e vence depois (ex.: C6): até o dia 9 entra na fatura do mesmo mês", () => {
    expect(mesDaFatura("2026-10-05", 9)).toBe("2026-10");
    expect(mesDaFatura("2026-10-09", 9)).toBe("2026-10");
    expect(mesDaFatura("2026-10-10", 9)).toBe("2026-11");
    expect(mesDaFatura("2026-10-10", 9, 16)).toBe("2026-11");
  });

  it("CB24: cartão que fecha dia 28 e vence dia 5: a fatura vence no mês seguinte ao fechamento", () => {
    expect(mesDaFatura("2026-10-20", 28, 5)).toBe("2026-11");
    expect(mesDaFatura("2026-10-29", 28, 5)).toBe("2026-12");
  });

  it("CB25: virada de ano", () => {
    expect(mesDaFatura("2026-12-15", 9)).toBe("2027-01");
    expect(mesDaFatura("2026-12-30", 28, 5)).toBe("2027-02");
  });

  it("sem dia de fechamento, vale o padrão do mês seguinte (RM40)", () => {
    expect(mesDaFatura("2026-10-01")).toBe("2026-11");
    expect(mesDaFatura("2026-10-31", null, null)).toBe("2026-11");
  });

  it("fechamento depois do último dia do mês (ex.: 31 em fevereiro) conta como o fim do mês", () => {
    expect(mesDaFatura("2027-02-28", 31)).toBe("2027-02");
  });

  it("data inválida é recusada", () => {
    expect(() => mesDaFatura("10/10/2026", 9)).toThrow();
  });
});

describe("provisões no cartão e encerradas (RM47, RM48)", () => {
  it("CB26, RM47: a forma de pagamento acompanha a provisão e não muda o cálculo", () => {
    const comForma = dadosVazios({ provisoes: [provisao("mercado", "2026-11", 600, { forma: CARTAO })] });
    const semForma = dadosVazios({ provisoes: [provisao("mercado", "2026-11", 600)] });
    const [, a] = calcularProjecao(comForma, { mesAtual: "2026-10" }).meses;
    const [, b] = calcularProjecao(semForma, { mesAtual: "2026-10" }).meses;
    expect(a.provisoes[0].forma).toEqual(CARTAO);
    expect(a.saldoFinal).toBe(b.saldoFinal);
    expect(a.totalFaturas).toBe(0); // provisão nunca entra na fatura real
    expect(a.totalProvisoes).toBe(reais(600));
  });

  it("CB27, RM48: provisão encerrada deixa de contar e mostra a sobra, mesmo num mês atual ou futuro", () => {
    const dados = dadosVazios({
      provisoes: [provisao("mercado", "2026-11", 600, { forma: CARTAO, excecoes: [{ mes: "2026-11", encerrada: true }] })],
      lancamentos: [gasto("2026-11", 250, { forma: CARTAO, provisao: { provisaoId: "mercado", mes: "2026-11" } })],
    });
    const novembro = calcularProjecao(dados, { mesAtual: "2026-10" }).meses[1];
    expect(novembro.provisoes[0]).toMatchObject({ encerrada: true, restante: 0, sobra: reais(350) });
    expect(novembro.saldoFinal).toBe(reais(1000 - 250));
  });
});
