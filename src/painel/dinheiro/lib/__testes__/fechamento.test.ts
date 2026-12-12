import { describe, expect, it } from "vitest";
import { compraPertoDoFechamento, diasAteOFechamento } from "../fechamento";

describe("compra perto do fechamento do cartão", () => {
  it("conta os dias até o próximo fechamento, inclusive virando o mês", () => {
    expect(diasAteOFechamento("2026-10-05", 5)).toBe(0);
    expect(diasAteOFechamento("2026-10-03", 5)).toBe(2);
    expect(diasAteOFechamento("2026-10-06", 5)).toBe(30);
    // Fecha dia 1: a compra de 30/10 está a 2 dias do fechamento de 1/11.
    expect(diasAteOFechamento("2026-10-30", 1)).toBe(2);
    expect(diasAteOFechamento("2026-12-31", 1)).toBe(1);
    // Fecha dia 31 em mês de 30 dias: fecha no último dia.
    expect(diasAteOFechamento("2026-11-29", 31)).toBe(1);
    expect(diasAteOFechamento("2027-02-27", 30)).toBe(1);
  });

  it("avisa no dia do fechamento e até 2 dias antes; não avisa sem fechamento ou sem data", () => {
    expect(compraPertoDoFechamento("2026-10-03", 5)).toBe(true);
    expect(compraPertoDoFechamento("2026-10-05", 5)).toBe(true);
    expect(compraPertoDoFechamento("2026-10-02", 5)).toBe(false);
    expect(compraPertoDoFechamento("2026-10-06", 5)).toBe(false);
    expect(compraPertoDoFechamento("2026-10-03", null)).toBe(false);
    expect(compraPertoDoFechamento(undefined, 5)).toBe(false);
    expect(compraPertoDoFechamento("2026-10", 5)).toBe(false);
  });
});
