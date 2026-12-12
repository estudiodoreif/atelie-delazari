import { describe, expect, it } from "vitest";
import { faturasDeHoje } from "../faturas";

describe("faturasDeHoje (primeiro uso)", () => {
  it("antes do fechamento: só a aberta, que vence no mês", () => {
    // Fecha dia 9, vence dia 16. Hoje, 3/out: compra cai na fatura de outubro; a de setembro já venceu.
    expect(faturasDeHoje("2026-10-03", "2026-10", 9, 16)).toEqual({ aberta: "2026-10", fechada: null });
  });
  it("entre o fechamento e o vencimento: a fechada ainda não foi paga", () => {
    // Hoje, 12/out: a de outubro fechou dia 9 e vence dia 16; compras novas vão para novembro.
    expect(faturasDeHoje("2026-10-12", "2026-10", 9, 16)).toEqual({ aberta: "2026-11", fechada: "2026-10" });
  });
  it("depois do vencimento: a fechada já foi paga", () => {
    expect(faturasDeHoje("2026-10-20", "2026-10", 9, 16)).toEqual({ aberta: "2026-11", fechada: null });
  });
  it("vence no mês seguinte ao fechamento", () => {
    // Fecha dia 25, vence dia 5. Hoje, 27/out: a que fechou dia 25 vence em novembro; compras novas, em dezembro.
    expect(faturasDeHoje("2026-10-27", "2026-10", 25, 5)).toEqual({ aberta: "2026-12", fechada: "2026-11" });
  });
  it("sem dia de fechamento: só a aberta, no mês seguinte", () => {
    expect(faturasDeHoje("2026-10-03", "2026-10", null, null)).toEqual({ aberta: "2026-11", fechada: null });
  });
});
