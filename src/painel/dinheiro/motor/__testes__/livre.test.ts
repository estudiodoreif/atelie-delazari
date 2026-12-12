import { describe, expect, it } from "vitest";
import { intervaloDeMeses, livrePorDia, livreParaGastar, type MesProjetado, type Projecao } from "../index";

const reais = (v: number) => Math.round(v * 100);

/** Projeção mínima: só o que a RM52 lê (mês, saldo final e saídas). */
function projecao(inicio: string, saldos: number[], saidas = 2000): Projecao {
  const meses = intervaloDeMeses(inicio, saldos.length).map(
    (mes, i) => ({ mes, saldoFinal: reais(saldos[i]), fixas: reais(saidas), debito: 0, totalFaturas: 0, totalProvisoes: 0 }) as unknown as MesProjetado,
  );
  return { meses, previstosEmMesesPassados: [] };
}

describe("RM52: livre para gastar hoje", () => {
  it("CB38: o menor saldo final do horizonte, com o mês que limita", () => {
    const r = livreParaGastar(projecao("2026-10", [1200, 800, 1500, 900, 600, 300, 700, 800, 900, 1000, 1100, 1200]), "2026-10");
    expect(r).toMatchObject({ valor: reais(300), mesLimite: "2027-03", negativo: undefined, apertado: false });
  });

  it("CB39: com mês negativo, livre zero e aviso do primeiro mês negativo", () => {
    const r = livreParaGastar(projecao("2026-10", [1200, 800, 500, 200, -340, -120, 400, 500, 600, 700, 800, 900]), "2026-10");
    expect(r.valor).toBe(0);
    expect(r.negativo).toEqual({ mes: "2027-02", saldo: reais(-340) });
    expect(r.apertado).toBe(false);
  });

  it("CB40: por dia, contando hoje, arredondado para baixo no centavo", () => {
    expect(livrePorDia(reais(300), 26)).toBe(1153);
    expect(livrePorDia(reais(300), 1)).toBe(reais(300));
  });

  it("CB41: aperto leve quando o mês que limita sobra menos de 10% do que sai nele", () => {
    expect(livreParaGastar(projecao("2026-10", [1000, 150, 900]), "2026-10")).toMatchObject({ valor: reais(150), apertado: true });
    expect(livreParaGastar(projecao("2026-10", [1000, 300, 900]), "2026-10")).toMatchObject({ valor: reais(300), apertado: false });
  });

  it("CB42: uso que começa no futuro conta a partir do mês de início; meses passados não entram", () => {
    expect(livreParaGastar(projecao("2026-12", [500, 400, 600]), "2026-10")).toMatchObject({ valor: reais(400), mesLimite: "2027-01" });
    expect(livreParaGastar(projecao("2026-08", [-50, 100, 700, 600]), "2026-10")).toMatchObject({ valor: reais(600), mesLimite: "2026-11" });
  });

  it("só considera 12 meses a partir do atual", () => {
    const saldos = [...Array(12).fill(1000), -500];
    expect(livreParaGastar(projecao("2026-10", saldos), "2026-10").negativo).toBeUndefined();
  });
});
