import { describe, expect, it } from "vitest";
import { dataDeHoje, formatarReais, lerReais, mesCurto, mesDeHoje, mesLongo } from "../formato";

describe("valores em reais (mapa de telas, seção 9: digitação de valores)", () => {
  it.each([
    ["1.234,56", 123456],
    ["1234,56", 123456],
    ["1234.56", 123456],
    ["R$ 12", 1200],
    ["12,5", 1250],
    ["0,05", 5],
    ["-50", -5000],
    ["−50,10", -5010],
    ["1.000.000", 100000000],
  ])("lê %s como %i centavos", (texto, centavos) => {
    expect(lerReais(texto)).toBe(centavos);
  });

  it.each(["", "abc", "1,234", "12,345", "1.23.4", "--5"])("recusa %s", (texto) => {
    expect(lerReais(texto)).toBeNull();
  });

  it("formata com R$ e sinal de menos tipográfico", () => {
    expect(formatarReais(123456).replace(/\s/g, " ")).toBe("R$ 1.234,56");
    expect(formatarReais(-595).replace(/\s/g, " ")).toBe("−R$ 5,95");
  });
});

describe("meses", () => {
  it("nomes curtos e longos", () => {
    expect(mesCurto("2026-10")).toBe("out 26");
    expect(mesLongo("2027-03")).toBe("março de 2027");
  });

  it("o mês de hoje segue o fuso de São Paulo", () => {
    // 1º/11/2026 às 01h00 UTC ainda é 31/10 em São Paulo.
    expect(mesDeHoje(new Date("2026-11-01T01:00:00Z"))).toBe("2026-10");
  });
});

describe("data de hoje", () => {
  it("segue o fuso de São Paulo", () => {
    expect(dataDeHoje(new Date("2026-11-01T01:00:00Z"))).toBe("2026-10-31");
  });
});
