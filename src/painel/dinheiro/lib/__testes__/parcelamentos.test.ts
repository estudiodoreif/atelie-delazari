import { describe, expect, it } from "vitest";
import { gerarParcelas, type CompraParcelada } from "@/painel/dinheiro/motor";
import { resumirParcelamentos } from "../parcelamentos";

const compra = (id: string, n: number, valor: number, inicio: string, pagas: number[] = []): CompraParcelada => ({
  id,
  descricao: id,
  cartaoId: "a",
  parcelas: gerarParcelas({ valorParcela: valor }, n, inicio).map((p) => (pagas.includes(p.numero) ? { ...p, situacao: "paga" as const } : p)),
});

describe("Cartões e parcelamentos (T23)", () => {
  it("separa ativos e concluídos, soma o que falta e diz quando fica livre de parcelas", () => {
    const r = resumirParcelamentos([
      compra("geladeira", 10, 24000, "2026-10", [1]),
      compra("curso", 3, 18900, "2026-10"),
      compra("tenis", 2, 10000, "2026-08", [1, 2]),
    ]);
    expect(r.ativos.map((a) => a.compra.id)).toEqual(["curso", "geladeira"]);
    expect(r.concluidos.map((c) => c.compra.id)).toEqual(["tenis"]);
    expect(r.ativos[1].proxima?.numero).toBe(2);
    expect(r.faltaPagar).toBe(9 * 24000 + 3 * 18900);
    expect(r.livreEm).toBe("2027-08");
  });

  it("sem parcelamento ativo, não há mês de livre", () => {
    expect(resumirParcelamentos([]).livreEm).toBeUndefined();
  });
});
