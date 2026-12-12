import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { ehErro, ehPedidoDeMapeamento, lerExtrato, montarProposta } from "@/painel/dinheiro/lib/extrato";
import { limparDescricao } from "@/painel/dinheiro/lib/extrato/limpar";
import { centavosDoTexto, dataDoTexto } from "@/painel/dinheiro/lib/extrato/numeros";
import type { Extrato, Transacao } from "@/painel/dinheiro/lib/extrato";

/** Casos da importação (CI1 a CI15) de docs/importacao-extrato.md. Valores e nomes fictícios. */

const HOJE = "2026-10-17";
const exemplo = (nome: string) => new Uint8Array(readFileSync(join(__dirname, "exemplos", nome)));

function extrato(transacoes: Transacao[], saldo = 234015, ate = HOJE): Extrato {
  return { formato: "ofx", transacoes: [...transacoes].sort((a, b) => a.data.localeCompare(b.data)), saldo: { valor: saldo, data: ate } };
}

/** Pontas do extrato: um gasto qualquer em 19/07 e outro em 17/10, para o período ter 91 dias. */
const PONTAS: Transacao[] = [
  { data: "2026-07-19", descricao: "PADARIA PAO QUENTE", valor: -1200 },
  { data: HOJE, descricao: "PADARIA PAO QUENTE", valor: -3100 },
];

function lido(nome: string): Extrato {
  const r = lerExtrato(exemplo(nome));
  if (ehErro(r) || ehPedidoDeMapeamento(r)) throw new Error(`não leu ${nome}`);
  return r;
}

describe("leitura", () => {
  it("lê valores em centavos sem passar por decimais", () => {
    expect(centavosDoTexto("-1500.00", ".")).toBe(-150000);
    expect(centavosDoTexto("1.234,56", ",")).toBe(123456);
    expect(centavosDoTexto("0.1", ".")).toBe(10);
    expect(centavosDoTexto("-12,3")).toBe(-1230);
    expect(centavosDoTexto("(50,00)")).toBe(-5000);
    expect(centavosDoTexto("R$ 1.000")).toBe(100000);
    expect(centavosDoTexto("abc")).toBeNull();
  });

  it("lê datas de OFX e de CSV", () => {
    expect(dataDoTexto("20261017120000[-3:BRT]")).toBe("2026-10-17");
    expect(dataDoTexto("17/10/2026")).toBe("2026-10-17");
    expect(dataDoTexto("7/9/26")).toBe("2026-09-07");
    expect(dataDoTexto("2026-10-17")).toBe("2026-10-17");
    expect(dataDoTexto("31/02/2026")).toBeNull();
  });

  it("CI1: OFX 1.x em SGML e Windows-1252, com acentos e valores exatos", () => {
    const e = lido("sgml-1252.ofx");
    expect(e.banco).toBe("Nubank");
    expect(e.transacoes).toHaveLength(5);
    expect(e.transacoes[0]).toEqual({ data: "2026-08-10", descricao: "PIX ENVIADO IMOBILIARIA SOL ALUGUÉL 4521", valor: -150000 });
    expect(e.transacoes.find((t) => t.valor > 0)).toEqual({ data: "2026-09-05", descricao: "PIX RECEBIDO JOÃO & CIA", valor: 123456 });
    expect(e.transacoes.find((t) => t.descricao === "TARIFA AVULSA")?.valor).toBe(-10);
    expect(e.saldo).toEqual({ valor: 234015, data: "2026-10-17" });
  });

  it("CI2: o mesmo extrato em OFX 2.x XML dá o mesmo resultado", () => {
    const sgml = lido("sgml-1252.ofx");
    const xml = lido("xml.ofx");
    expect(xml.transacoes).toEqual(sgml.transacoes);
    expect(xml.saldo).toEqual(sgml.saldo);
    expect(xml.banco).toBe(sgml.banco);
  });

  it("CI13: CSV do Inter com 1.234,56 e cabeçalho de 4 linhas, sem mapeamento", () => {
    const e = lido("inter.csv");
    expect(e.formato).toBe("csv");
    expect(e.transacoes).toHaveLength(5);
    expect(e.transacoes[1]).toEqual({ data: "2026-09-05", descricao: "João", valor: 123456 });
    expect(e.saldo).toEqual({ valor: 234015, data: "2026-10-15" });
  });

  it("CI14: CSV sem cabeçalho reconhecível pede o mapeamento, e lê depois de mapeado", () => {
    const r = lerExtrato(exemplo("desconhecido.csv"));
    expect(ehPedidoDeMapeamento(r)).toBe(true);
    if (!ehPedidoDeMapeamento(r)) return;
    expect(r.amostra.length).toBeGreaterThan(0);
    const mapeado = lerExtrato(exemplo("desconhecido.csv"), { data: 0, descricao: 1, valor: 3, linhaDoCabecalho: -1, separador: r.separador });
    expect(ehErro(mapeado) || ehPedidoDeMapeamento(mapeado)).toBe(false);
    if (ehErro(mapeado) || ehPedidoDeMapeamento(mapeado)) return;
    expect(mapeado.transacoes.map((t) => t.valor)).toEqual([-15000, -2000, 30000]);
  });

  it("recusa PDF, arquivo vazio e arquivo grande demais", () => {
    expect(lerExtrato(new TextEncoder().encode("%PDF-1.7 ..."))).toEqual({ erro: "formato" });
    expect(lerExtrato(new Uint8Array())).toEqual({ erro: "vazio" });
    expect(lerExtrato(new Uint8Array(6 * 1024 * 1024))).toEqual({ erro: "grande" });
    expect(lerExtrato(new TextEncoder().encode("OFXHEADER:100\n<OFX></OFX>"))).toEqual({ erro: "vazio" });
  });
});

describe("limpeza da descrição", () => {
  it("tira datas, números longos e o meio de pagamento", () => {
    expect(limparDescricao("PIX ENVIADO 12/09 IMOBILIARIA SOL 4521")).toEqual({ chave: "IMOBILIARIA SOL", meio: "PIX ENVIADO" });
    expect(limparDescricao("PIX ENVIADO 10/10 IMOBILIARIA SOL 4521").chave).toBe("IMOBILIARIA SOL");
    expect(limparDescricao("Compra no débito - Mercado Bom").chave).toBe("MERCADO BOM");
    expect(limparDescricao("NETFLIX.COM").chave).toBe("NETFLIX");
  });
});

describe("proposta", () => {
  it("CI3: aluguel fixo de R$ 1.500 no dia 10 vira conta fixa", () => {
    const p = montarProposta(
      extrato([
        ...PONTAS,
        { data: "2026-08-10", descricao: "PIX ENVIADO 10/08 ALUGUEL APTO 4521", valor: -150000 },
        { data: "2026-09-10", descricao: "PIX ENVIADO 10/09 ALUGUEL APTO 4521", valor: -150000 },
        { data: "2026-10-10", descricao: "PIX ENVIADO 10/10 ALUGUEL APTO 4521", valor: -150000 },
      ]),
      HOJE,
    );
    expect(p.fixas).toHaveLength(1);
    expect(p.fixas[0]).toMatchObject({ valor: 150000, dia: 10, variavel: false, categoria: "Casa e contas", jaNoMes: true });
  });

  it("CI4: luz de R$ 180, R$ 212 e R$ 195 é conta variável pela média", () => {
    const p = montarProposta(
      extrato([
        ...PONTAS,
        { data: "2026-07-21", descricao: "DEBITO AUTOMATICO CELESC ENERGIA", valor: -18000 },
        { data: "2026-08-20", descricao: "DEBITO AUTOMATICO CELESC ENERGIA", valor: -21200 },
        { data: "2026-09-22", descricao: "DEBITO AUTOMATICO CELESC ENERGIA", valor: -19500 },
      ]),
      HOJE,
    );
    const luz = p.fixas.find((f) => f.categoria === "Casa e contas");
    expect(luz).toMatchObject({ valor: 19567, variavel: true, jaNoMes: false });
  });

  it("CI5: mercado 9 vezes em cada janela não é recorrente: vira reserva de Mercado", () => {
    const compras: Transacao[] = [];
    for (let j = 0; j < 3; j++)
      for (let i = 0; i < 9; i++) {
        const d = new Date(Date.UTC(2026, 6, 21 + j * 30 + i * 3)).toISOString().slice(0, 10);
        compras.push({ data: d, descricao: `COMPRA NO DEBITO MERCADO BOM ${d}`, valor: -9000 });
      }
    const p = montarProposta(extrato([...PONTAS, ...compras]), HOJE);
    expect(p.fixas).toHaveLength(0);
    expect(p.diaADia.find((g) => g.categoria === "Mercado")?.mediaMensal).toBeGreaterThan(70000);
  });

  it("CI6: salário de fim de mês (30/07, 29/08, 30/09) é um salário só, dia 30", () => {
    const p = montarProposta(
      extrato([
        ...PONTAS,
        { data: "2026-07-30", descricao: "TED RECEBIDA EMPRESA FICTICIA LTDA", valor: 620000 },
        { data: "2026-08-29", descricao: "TED RECEBIDA EMPRESA FICTICIA LTDA", valor: 620000 },
        { data: "2026-09-30", descricao: "TED RECEBIDA EMPRESA FICTICIA LTDA", valor: 620000 },
        { data: "2026-08-15", descricao: "PIX RECEBIDO ALUNO VIOLAO", valor: 40000 },
        { data: "2026-09-15", descricao: "PIX RECEBIDO ALUNO VIOLAO", valor: 40000 },
      ]),
      HOJE,
    );
    expect(p.entradas).toHaveLength(2);
    expect(p.entradas.find((e) => e.tipoReceita === "salario")).toMatchObject({ valor: 620000, dia: 30, ocorrencias: 3, jaNoMes: false });
    expect(p.entradas.find((e) => e.tipoReceita === "outras")?.valor).toBe(40000);
  });

  it("CI7: pagamentos de fatura do Nubank viram o cartão e a reserva da fatura média", () => {
    const p = montarProposta(
      extrato([
        ...PONTAS,
        { data: "2026-08-07", descricao: "PAGAMENTO FATURA NUBANK", valor: -210000 },
        { data: "2026-09-07", descricao: "PAGAMENTO FATURA NUBANK", valor: -180000 },
        { data: "2026-10-07", descricao: "PAGAMENTO FATURA NUBANK", valor: -240000 },
      ]),
      HOJE,
    );
    expect(p.cartoes).toEqual([{ chave: "cartao:Nubank", nome: "Nubank", diaVencimento: 7, faturaMedia: 210000, pagaNesteMes: true }]);
    expect(p.fixas).toHaveLength(0);
  });

  it("CI8 e CI9: o que já saiu neste mês está no saldo; o que vence depois ainda vai sair", () => {
    const p = montarProposta(
      extrato([
        ...PONTAS,
        { data: "2026-08-05", descricao: "NETFLIX.COM", valor: -4490 },
        { data: "2026-09-05", descricao: "NETFLIX.COM", valor: -4490 },
        { data: "2026-10-05", descricao: "NETFLIX.COM", valor: -4490 },
        { data: "2026-08-25", descricao: "BOLETO CONDOMINIO RESIDENCIAL", valor: -48000 },
        { data: "2026-09-25", descricao: "BOLETO CONDOMINIO RESIDENCIAL", valor: -48000 },
      ]),
      HOJE,
    );
    expect(p.fixas.find((f) => f.valor === 4490)?.jaNoMes).toBe(true);
    expect(p.fixas.find((f) => f.valor === 48000)).toMatchObject({ jaNoMes: false, dia: 25 });
  });

  it("CI10: mercado com média de R$ 800 e R$ 300 já gastos em outubro deixa R$ 500 para o mês", () => {
    const p = montarProposta(
      extrato([
        { data: "2026-07-19", descricao: "MERCADO BOM", valor: -80000 },
        { data: "2026-08-18", descricao: "MERCADO BOM", valor: -80000 },
        { data: "2026-08-19", descricao: "MERCADO BOM", valor: -80000 },
        { data: "2026-09-20", descricao: "MERCADO BOM", valor: -50000 },
        { data: "2026-10-02", descricao: "MERCADO BOM", valor: -10000 },
        { data: "2026-10-09", descricao: "MERCADO BOM", valor: -10000 },
        { data: HOJE, descricao: "MERCADO BOM", valor: -10000 },
        { data: "2026-09-21", descricao: "MERCADO BOM", valor: -20000 },
      ]),
      HOJE,
    );
    const mercado = p.diaADia.find((g) => g.categoria === "Mercado")!;
    expect(mercado.mediaMensal).toBe(112100 - (112100 % 100));
    expect(mercado.gastoNoMes).toBe(30000);
    expect(mercado.restanteNoMes).toBe(mercado.mediaMensal - 30000);
    expect(p.lancamentosDoMes.map((l) => l.valor)).toEqual([10000, 10000, 10000]);
    expect(p.lancamentosDoMes.every((l) => l.categoria === "Mercado")).toBe(true);
  });

  it("CI11: transferência para a própria conta e aplicação/resgate ficam de fora", () => {
    const p = montarProposta(
      extrato([
        ...PONTAS,
        { data: "2026-08-01", descricao: "TRANSF ENTRE CONTAS PROPRIAS", valor: -100000 },
        { data: "2026-09-01", descricao: "APLICACAO CDB", valor: -50000 },
        { data: "2026-09-10", descricao: "RESGATE CDB", valor: 50000 },
        { data: "2026-09-30", descricao: "RENDIMENTO", valor: 37 },
      ]),
      HOJE,
    );
    expect(p.deixadosDeFora.map((d) => d.motivo).sort()).toEqual(["rendimento", "transferencia", "transferencia", "transferencia"]);
    expect(p.diaADia.find((g) => g.mediaMensal >= 30000)).toBeUndefined();
    expect(p.entradas).toHaveLength(0);
  });

  it("CI12: extrato de 34 dias avisa período curto e ainda acha o que se repete nas duas janelas", () => {
    const p = montarProposta(
      extrato([
        { data: "2026-09-14", descricao: "PADARIA", valor: -1000 },
        { data: "2026-09-15", descricao: "ACADEMIA FORMA", valor: -9990 },
        { data: "2026-10-15", descricao: "ACADEMIA FORMA", valor: -9990 },
        { data: HOJE, descricao: "PADARIA", valor: -2500 },
      ]),
      HOJE,
    );
    expect(p.dias).toBe(34);
    expect(p.avisos.periodoCurto).toBe(true);
    expect(p.fixas.map((f) => f.valor)).toEqual([9990]);
  });

  it("CI15: compra e estorno do mesmo valor no extrato ficam os dois de fora", () => {
    const p = montarProposta(
      extrato([
        ...PONTAS,
        { data: "2026-09-02", descricao: "LOJA DE ROUPA", valor: -12000 },
        { data: "2026-09-04", descricao: "ESTORNO LOJA DE ROUPA", valor: 12000 },
      ]),
      HOJE,
    );
    expect(p.deixadosDeFora.filter((d) => d.motivo === "estorno").reduce((s, d) => s + d.ocorrencias, 0)).toBe(2);
    expect(p.lancamentosDoMes.some((l) => l.valor === 12000)).toBe(false);
  });

  it("saldo: sugerido do arquivo, desatualizado depois de ontem e vazio quando o extrato é antigo", () => {
    expect(montarProposta(extrato(PONTAS), HOJE)).toMatchObject({ saldo: 234015, avisos: { saldoDesatualizado: false, extratoAntigo: false } });
    const ate = "2026-10-12";
    const doze = extrato([PONTAS[0], { ...PONTAS[1], data: ate }], 234015, ate);
    expect(montarProposta(doze, HOJE)).toMatchObject({ saldo: 234015, avisos: { saldoDesatualizado: true, extratoAntigo: false } });
    const antigo = extrato([PONTAS[0], { ...PONTAS[1], data: "2026-10-02" }], 234015, "2026-10-02");
    expect(montarProposta(antigo, HOJE)).toMatchObject({ saldo: undefined, avisos: { extratoAntigo: true } });
  });
});
