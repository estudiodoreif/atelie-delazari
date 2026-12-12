import { describe, expect, it } from "vitest";
import { editarParcelamento, gerarParcelas, previaDaEdicao, type CompraParcelada, type EdicaoParcelamento } from "../index";

const reais = (v: number) => Math.round(v * 100);

/** Compra de N parcelas iguais a partir de nov/26, com as parcelas de `pagas` já pagas. */
function compra(quantidade: number, valorParcela: number, pagas: number[] = [], cartaoId = "a"): CompraParcelada {
  const parcelas = gerarParcelas({ valorParcela: reais(valorParcela) }, quantidade, "2026-11").map((p) =>
    pagas.includes(p.numero) ? { ...p, situacao: "paga" as const } : p,
  );
  return { id: "c1", descricao: "Geladeira", cartaoId, parcelas };
}

function editar(c: CompraParcelada, e: EdicaoParcelamento) {
  const r = editarParcelamento(c, e);
  if (!r.ok) throw new Error(r.motivo);
  return r.compra;
}

const valores = (c: CompraParcelada) => c.parcelas.map((p) => p.valor / 100);
const soma = (c: CompraParcelada) => c.parcelas.reduce((s, p) => s + p.valor, 0);

describe("RM51: editar parcelamento", () => {
  it("CB30: novo total vai para as não pagas, com os centavos na primeira delas", () => {
    const depois = editar(compra(10, 100, [1, 2, 3]), { quantidade: 10, valor: { valorTotal: reais(1300) } });
    expect(valores(depois)).toEqual([100, 100, 100, 142.9, 142.85, 142.85, 142.85, 142.85, 142.85, 142.85]);
    expect(soma(depois)).toBe(reais(1300));
  });

  it("CB31: parcelas pagas fora de ordem não mudam", () => {
    const depois = editar(compra(6, 100, [1, 3]), { quantidade: 6, valor: { valorTotal: reais(800) } });
    expect(valores(depois)).toEqual([100, 150, 100, 150, 150, 150]);
  });

  it("CB32: aumentar o número mantém o total e acrescenta meses no fim", () => {
    const antes = compra(6, 100, [1, 2]);
    const depois = editar(antes, { quantidade: 8 });
    expect(valores(depois)).toEqual([100, 100, 66.7, 66.66, 66.66, 66.66, 66.66, 66.66]);
    expect(soma(depois)).toBe(reais(600));
    expect(depois.parcelas.map((p) => p.mes).slice(5)).toEqual(["2027-04", "2027-05", "2027-06"]);
    expect(depois.parcelas.every((p) => p.total === 8)).toBe(true);
  });

  it("CB33: diminuir abaixo das pagas é bloqueado; igual às pagas apaga o resto; diferença sem parcela é bloqueada", () => {
    const antes = compra(10, 100, [1, 2, 3, 4]);
    expect(editarParcelamento(antes, { quantidade: 3 })).toMatchObject({ ok: false, motivo: expect.stringContaining("pelo menos 4") });
    const quatro = editar(antes, { quantidade: 4, valor: { valorTotal: reais(400) } });
    expect(quatro.parcelas.map((p) => `${p.numero}/${p.total}`)).toEqual(["1/4", "2/4", "3/4", "4/4"]);
    expect(editarParcelamento(antes, { quantidade: 4, valor: { valorTotal: reais(450) } })).toMatchObject({
      ok: false,
      motivo: expect.stringContaining("não sobra parcela"),
    });
  });

  it("CB34: o mínimo é o número da última parcela paga", () => {
    const r = editarParcelamento(compra(10, 100, [1, 2, 3, 5]), { quantidade: 4 });
    expect(r).toMatchObject({ ok: false, motivo: expect.stringContaining("parcela 5 já foi paga") });
    expect(editarParcelamento(compra(10, 100, [1, 2, 3, 5]), { quantidade: 5 }).ok).toBe(true);
  });

  it("CB35: pelo valor da parcela, sem arredondar (RM25)", () => {
    const depois = editar(compra(5, 100, [1, 2]), { quantidade: 5, valor: { valorParcela: reais(99.99) } });
    expect(valores(depois)).toEqual([100, 100, 99.99, 99.99, 99.99]);
    expect(soma(depois)).toBe(reais(499.97));
  });

  it("CB36: trocar de cartão desfaz as ligações com provisões; com parcela paga é bloqueado; total menor que o pago também", () => {
    const ligada = compra(3, 100);
    ligada.parcelas[0] = { ...ligada.parcelas[0], provisao: { provisaoId: "teto-a", mes: "2026-11" } };
    const noB = editar(ligada, { quantidade: 3, cartaoId: "b" });
    expect(noB.cartaoId).toBe("b");
    expect(noB.parcelas.map((p) => p.mes)).toEqual(ligada.parcelas.map((p) => p.mes));
    expect(noB.parcelas.some((p) => p.provisao)).toBe(false);
    expect(editarParcelamento(compra(3, 100, [1]), { quantidade: 3, cartaoId: "b" })).toMatchObject({
      ok: false,
      motivo: expect.stringContaining("cancele"),
    });
    expect(editarParcelamento(compra(3, 100, [1, 2]), { quantidade: 3, valor: { valorTotal: reais(150) } })).toMatchObject({
      ok: false,
      motivo: expect.stringContaining("menor que o já pago"),
    });
  });

  it("CB37: compra que começou antes do início do uso: as parcelas de antes não voltam e contam para o mínimo", () => {
    const antes = compra(10, 100);
    antes.parcelas = antes.parcelas.filter((p) => p.numero >= 5);
    const depois = editar(antes, { quantidade: 12 });
    expect(depois.parcelas.map((p) => p.numero)).toEqual([5, 6, 7, 8, 9, 10, 11, 12]);
    expect(soma(depois)).toBe(reais(600));
    expect(depois.parcelas.at(-1)?.mes).toBe("2027-10");
    expect(editarParcelamento(antes, { quantidade: 4 })).toMatchObject({ ok: false, motivo: expect.stringContaining("pelo menos 5") });
  });

  it("CB45: mudar o mês da primeira fatura leva todas as parcelas juntas e desfaz as ligações; com parcela paga é bloqueado", () => {
    const ligada = compra(3, 100);
    ligada.parcelas[0] = { ...ligada.parcelas[0], provisao: { provisaoId: "teto-a", mes: "2026-11" } };
    const antes = editar(ligada, { quantidade: 3, mesPrimeiraFatura: "2026-10" });
    expect(antes.parcelas.map((p) => p.mes)).toEqual(["2026-10", "2026-11", "2026-12"]);
    expect(valores(antes)).toEqual([100, 100, 100]);
    expect(antes.parcelas.some((p) => p.provisao)).toBe(false);
    // A entrada não muda (a tela usa a mesma compra para a prévia).
    expect(ligada.parcelas[0].mes).toBe("2026-11");
    expect(previaDaEdicao(ligada, antes)).toMatchObject({ mudadas: 3, primeiroMes: "2026-10", ultimoMes: "2026-12" });

    // Junto com mais parcelas: as novas seguem o novo mês.
    const cinco = editar(ligada, { quantidade: 5, mesPrimeiraFatura: "2027-01" });
    expect(cinco.parcelas.map((p) => p.mes)).toEqual(["2027-01", "2027-02", "2027-03", "2027-04", "2027-05"]);

    // O mesmo mês não é mudança: as ligações ficam.
    expect(editar(ligada, { quantidade: 3, mesPrimeiraFatura: "2026-11" }).parcelas[0].provisao).toEqual({ provisaoId: "teto-a", mes: "2026-11" });
    expect(editarParcelamento(compra(3, 100, [1]), { quantidade: 3, mesPrimeiraFatura: "2026-10" })).toMatchObject({
      ok: false,
      motivo: expect.stringContaining("parcelas pagas"),
    });
    expect(editarParcelamento(compra(3, 100, [1]), { quantidade: 3, mesPrimeiraFatura: "2026-11" }).ok).toBe(true);
  });

  it("parcela 'já no saldo inicial' é tratada como paga; a prévia conta só as não pagas que mudam", () => {
    const antes = compra(4, 100);
    antes.parcelas[0] = { ...antes.parcelas[0], jaNoSaldoInicial: true };
    const depois = editar(antes, { quantidade: 4, valor: { valorTotal: reais(700) } });
    expect(valores(depois)).toEqual([100, 200, 200, 200]);
    expect(previaDaEdicao(antes, depois)).toMatchObject({
      mudadas: 3,
      removidas: 0,
      valorAntes: reais(100),
      valorDepois: reais(200),
      primeiroMes: "2026-12",
      ultimoMes: "2027-02",
    });
    expect(editarParcelamento(antes, { quantidade: 0 })).toMatchObject({ ok: false });
  });
});
