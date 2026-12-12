import { describe, expect, it } from "vitest";
import {
  aliquotaIOF,
  aliquotaIR,
  avaliarCdi,
  avaliarDolar,
  diasEntre,
  fechamentosDosMeses,
  fluxoNoPeriodo,
  somarDias,
  type MovimentoCarteira,
  type PontoDaSerie,
} from "@/painel/dinheiro/motor/investimentos";
import { reais } from "./ajuda";

/** Um CDI fixo de `taxa` % ao dia em todos os dias de `de` até `ate` (inclusive), fins de semana fora. */
function cdiFixo(de: string, ate: string, taxa = 0.05): PontoDaSerie[] {
  const serie: PontoDaSerie[] = [];
  for (let d = de; d <= ate; d = somarDias(d, 1)) {
    const dia = new Date(`${d}T12:00:00Z`).getUTCDay();
    if (dia !== 0 && dia !== 6) serie.push({ data: d, valor: taxa });
  }
  return serie;
}

const aplicacao = (data: string, valor: number): MovimentoCarteira => ({ tipo: "aplicacao", data, valor: reais(valor) });

describe("datas", () => {
  it("soma dias e conta dias corridos", () => {
    expect(somarDias("2026-02-27", 2)).toBe("2026-03-01");
    expect(diasEntre("2026-01-01", "2026-12-31")).toBe(364);
  });
});

describe("renda fixa no CDI", () => {
  // 2026-11-02 é segunda-feira.
  const cdi = cdiFixo("2026-11-02", "2026-11-30");

  it("rende o CDI de cada dia útil do dia da aplicação até a véspera da avaliação", () => {
    // De segunda 02/11 a sexta 06/11: 5 dias úteis rendendo; avaliado no sábado.
    const r = avaliarCdi([aplicacao("2026-11-02", 1000)], cdi, 10_000, "2026-11-07");
    expect(r.bruto).toBe(Math.round(reais(1000) * 1.0005 ** 5));
    expect(r.aplicado).toBe(reais(1000));
    expect(r.rendimento).toBe(r.bruto - r.aplicado);
  });

  it("no dia da aplicação ainda não rendeu", () => {
    const r = avaliarCdi([aplicacao("2026-11-04", 1000)], cdi, 10_000, "2026-11-04");
    expect(r.bruto).toBe(reais(1000));
  });

  it("aplica o percentual do CDI", () => {
    const r = avaliarCdi([aplicacao("2026-11-02", 1000)], cdi, 12_000, "2026-11-03");
    expect(r.bruto).toBe(Math.round(reais(1000) * (1 + 0.0005 * 1.2)));
  });

  it("resgate sai do lote mais antigo primeiro", () => {
    const movs = [aplicacao("2026-11-02", 1000), aplicacao("2026-11-09", 500), { tipo: "resgate", data: "2026-11-16", valor: reais(1200) } as MovimentoCarteira];
    const r = avaliarCdi(movs, cdi, 10_000, "2026-11-16");
    // O primeiro lote (já com rendimento) sai inteiro; o segundo perde o resto do resgate.
    const primeiro = reais(1000) * 1.0005 ** 10;
    const segundo = reais(500) * 1.0005 ** 5;
    expect(r.bruto).toBe(Math.round(primeiro + segundo - reais(1200)));
    expect(r.aplicado).toBeLessThan(reais(500));
  });

  it("acerto troca o estimado pelo saldo real e mantém o aplicado", () => {
    const movs = [aplicacao("2026-11-02", 1000), { tipo: "acerto", data: "2026-11-10", valor: reais(1010) } as MovimentoCarteira];
    const r = avaliarCdi(movs, cdi, 10_000, "2026-11-10");
    expect(r.bruto).toBe(reais(1010));
    expect(r.aplicado).toBe(reais(1000));
    expect(r.rendimento).toBe(reais(10));
  });

  it("acerto sem aplicações vira o ponto de partida", () => {
    const r = avaliarCdi([{ tipo: "acerto", data: "2026-11-02", valor: reais(5000) }], cdi, 10_000, "2026-11-02");
    expect(r.bruto).toBe(reais(5000));
    expect(r.aplicado).toBe(reais(5000));
  });

  it("desconta IOF nos primeiros 30 dias e IR regressivo", () => {
    const r = avaliarCdi([aplicacao("2026-11-02", 1000)], cdi, 10_000, "2026-11-12");
    const ganho = r.bruto - r.aplicado;
    // 10 dias corridos: IOF de 66% do rendimento, IR de 22,5% sobre o resto.
    expect(Math.abs(r.iof - ganho * 0.66)).toBeLessThanOrEqual(1);
    expect(Math.abs(r.ir - ganho * 0.34 * 0.225)).toBeLessThanOrEqual(1);
    expect(r.liquido).toBe(r.bruto - r.iof - r.ir);
    expect(r.aliquotaIR).toBe(0.225);
  });

  it("alíquotas", () => {
    expect(aliquotaIOF(1)).toBe(0.96);
    expect(aliquotaIOF(29)).toBe(0.03);
    expect(aliquotaIOF(30)).toBe(0);
    expect(aliquotaIR(180)).toBe(0.225);
    expect(aliquotaIR(181)).toBe(0.2);
    expect(aliquotaIR(721)).toBe(0.15);
  });

  it("sem movimentos, tudo zero", () => {
    expect(avaliarCdi([], cdi, 10_000, "2026-11-30")).toMatchObject({ bruto: 0, aplicado: 0, liquido: 0, aliquotaIR: null });
  });
});

describe("dólar", () => {
  const dolar: PontoDaSerie[] = [
    { data: "2026-11-02", valor: 5.5 },
    { data: "2026-11-03", valor: 5.6 },
    { data: "2026-11-10", valor: 6 },
  ];
  const compra = (data: string, usd: number, brl: number): MovimentoCarteira => ({ tipo: "aplicacao", data, valor: reais(brl), quantidade: reais(usd) });

  it("vale a quantidade pela cotação do dia e guarda o preço médio", () => {
    const r = avaliarDolar([compra("2026-11-02", 100, 560), compra("2026-11-03", 100, 580)], dolar, "2026-11-05");
    expect(r.quantidade).toBe(reais(200));
    expect(r.aplicado).toBe(reais(1140));
    expect(r.cotacao).toBe(5.6);
    expect(r.dataCotacao).toBe("2026-11-03");
    expect(r.bruto).toBe(reais(1120));
    expect(r.rendimento).toBe(reais(-20));
    expect(r.precoMedio).toBeCloseTo(5.7);
  });

  it("venda tira o custo médio da parte vendida", () => {
    const movs = [compra("2026-11-02", 200, 1100), { tipo: "resgate", data: "2026-11-10", valor: reais(600), quantidade: reais(100) } as MovimentoCarteira];
    const r = avaliarDolar(movs, dolar, "2026-11-10");
    expect(r.quantidade).toBe(reais(100));
    expect(r.aplicado).toBe(reais(550));
    expect(r.bruto).toBe(reais(600));
  });

  it("acerto corrige a quantidade sem mudar o custo", () => {
    const movs = [compra("2026-11-02", 100, 560), { tipo: "acerto", data: "2026-11-03", valor: 0, quantidade: reais(99) } as MovimentoCarteira];
    const r = avaliarDolar(movs, dolar, "2026-11-03");
    expect(r.quantidade).toBe(reais(99));
    expect(r.aplicado).toBe(reais(560));
  });

  it("sem cotação, vale o custo", () => {
    const r = avaliarDolar([compra("2026-11-02", 100, 560)], [], "2026-11-05");
    expect(r.bruto).toBe(reais(560));
    expect(r.cotacao).toBeNull();
  });
});

describe("períodos", () => {
  it("fluxo conta aplicações e resgates do período, não acertos", () => {
    const movs: MovimentoCarteira[] = [
      aplicacao("2026-10-31", 100),
      aplicacao("2026-11-05", 300),
      { tipo: "resgate", data: "2026-11-20", valor: reais(50) },
      { tipo: "acerto", data: "2026-11-21", valor: reais(999) },
    ];
    expect(fluxoNoPeriodo(movs, "2026-10-31", "2026-11-30")).toBe(reais(250));
  });

  it("fechamentos vão do primeiro mês até hoje, no máximo 12", () => {
    expect(fechamentosDosMeses("2026-10-15", "2026-11-29")).toEqual([
      { mes: "2026-10", data: "2026-10-31" },
      { mes: "2026-11", data: "2026-11-29" },
    ]);
    const longo = fechamentosDosMeses("2024-01-10", "2026-11-29");
    expect(longo).toHaveLength(12);
    expect(longo[0].mes).toBe("2025-12");
    expect(fechamentosDosMeses("2026-02-01", "2026-02-10")[0]).toEqual({ mes: "2026-02", data: "2026-02-10" });
  });
});
