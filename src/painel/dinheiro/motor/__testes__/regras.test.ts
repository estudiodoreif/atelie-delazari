import { describe, expect, it } from "vitest";
import {
  ErroDadosMotor,
  calcularProjecao,
  cancelarParcelamento,
  dividirEmParcelas,
  encerrarRecorrente,
  gerarParcelas,
  marcarOcorrencia,
  mesDaCompraPadrao,
  mudarDesteMesEmDiante,
  mudarSoEsteMes,
  simular,
  somar,
  escolherProvisaoParaAbater,
  sugerirProvisao,
  efetivarSimulacao,
  aplicarEfetivacao,
  saldosSemProvisoes,
  type CompraParcelada,
  type DadosMotor,
  type Recorrente,
} from "@/painel/dinheiro/motor";
import { CARTAO, DEBITO, FIXA, dadosVazios, gasto, provisao, reais, recorrenteDespesa } from "./ajuda";

// Cada teste cita a regra (RM) ou o caso de borda (CB) de docs/regras-do-motor.md.

const projetar = (dados: DadosMotor, mesAtual = "2026-10", quantidadeMeses = 13) =>
  calcularProjecao(dados, { mesAtual, quantidadeMeses });

const saldo = (dados: DadosMotor, mes: string, mesAtual = "2026-10") =>
  projetar(dados, mesAtual).meses.find((m) => m.mes === mes)!.saldoFinal;

const valoresPorMes = (dados: DadosMotor, mesAtual = "2026-10") =>
  Object.fromEntries(projetar(dados, mesAtual).meses.map((m) => [m.mes, m.saldoFinal]));

function compra(id: string, parcelas: CompraParcelada["parcelas"]): CompraParcelada {
  return { id, descricao: id, cartaoId: "c6", parcelas };
}

describe("equação e encadeamento", () => {
  it("CB1, RM5, RM7: sem lançamentos, todos os meses repetem o saldo inicial", () => {
    const { meses } = projetar(dadosVazios());
    expect(meses).toHaveLength(13);
    expect(meses[0].mes).toBe("2026-10");
    expect(meses[12].mes).toBe("2027-10");
    expect(meses.every((m) => m.saldoAnterior === reais(1000) && m.saldoFinal === reais(1000))).toBe(true);
  });

  it("seção 1: saldo final = anterior + receitas − fixas − débitos − faturas − restante das provisões + ajustes", () => {
    const dados = dadosVazios({
      receitas: [{ id: "s", tipo: "salario", valor: reais(5000), mes: "2026-10", situacao: "recebida" }],
      lancamentos: [
        gasto("2026-10", 300, { forma: FIXA }),
        gasto("2026-10", 200),
        gasto("2026-10", 400, { forma: CARTAO }),
        gasto("2026-10", 100, { provisao: { provisaoId: "mercado", mes: "2026-10" } }),
      ],
      provisoes: [provisao("mercado", "2026-10", 500)],
      ajustes: [{ id: "a", mes: "2026-10", valor: reais(-10), motivo: "conferência" }],
    });
    const [outubro, novembro] = projetar(dados).meses;
    expect(outubro).toMatchObject({
      saldoAnterior: reais(1000),
      fixas: reais(300),
      debito: reais(300),
      totalFaturas: reais(400),
      totalProvisoes: reais(400),
      ajustes: reais(-10),
      saldoFinal: reais(4590),
    });
    expect(outubro.receitas.total).toBe(reais(5000));
    expect(novembro.saldoAnterior).toBe(reais(4590)); // RM6
  });

  it("RM8, CB11: mudar um mês passado muda todos os saldos seguintes", () => {
    const antes = dadosVazios({ lancamentos: [gasto("2026-10", 100, { id: "x" })] });
    const depois = dadosVazios({ lancamentos: [gasto("2026-10", 150, { id: "x" })] });
    const a = valoresPorMes(antes, "2026-12");
    const b = valoresPorMes(depois, "2026-12");
    for (const mes of ["2026-10", "2026-11", "2026-12", "2027-06"]) {
      expect(b[mes]).toBe(a[mes] - reais(50));
    }
  });

  it("RM12: a situação não muda o saldo final", () => {
    const prevista = dadosVazios({ lancamentos: [gasto("2026-10", 100, { id: "x", situacao: "prevista" })] });
    const paga = dadosVazios({ lancamentos: [gasto("2026-10", 100, { id: "x", situacao: "paga" })] });
    expect(saldo(prevista, "2026-10")).toBe(saldo(paga, "2026-10"));
  });

  it("RM14, RM15: receitas por tipo, com o PJ do mês somando os recebimentos", () => {
    const dados = dadosVazios({
      receitas: [
        { id: "s", tipo: "salario", valor: reais(4000), mes: "2026-10", situacao: "prevista" },
        { id: "o", tipo: "outras", valor: reais(50), mes: "2026-10", situacao: "prevista" },
        { id: "r", tipo: "resgate", valor: reais(200), mes: "2026-10", situacao: "prevista" },
      ],
      recebimentosPJ: [
        { id: "p1", descricao: "cliente A", valor: reais(1000), mes: "2026-10", situacao: "prevista" },
        { id: "p2", descricao: "cliente B", valor: reais(300), mes: "2026-10", situacao: "recebida" },
      ],
    });
    expect(projetar(dados).meses[0].receitas).toEqual({
      total: reais(5550),
      porTipo: { salario: reais(4000), outras: reais(50), pj: reais(1300), resgate: reais(200) },
    });
  });
});

describe("cartão e faturas", () => {
  it("RM11: uma fatura por cartão, paga só quando todos os itens estão pagos", () => {
    const nubank = { tipo: "cartao", cartaoId: "nubank" } as const;
    const dados = dadosVazios({
      lancamentos: [
        gasto("2026-10", 100, { forma: CARTAO, situacao: "paga" }),
        gasto("2026-10", 50, { forma: CARTAO, situacao: "paga" }),
        gasto("2026-10", 70, { forma: nubank, situacao: "prevista" }),
      ],
    });
    const { faturas, totalFaturas } = projetar(dados).meses[0];
    expect(faturas).toEqual([
      { cartaoId: "c6", total: reais(150), situacao: "paga" },
      { cartaoId: "nubank", total: reais(70), situacao: "aberta" },
    ]);
    expect(totalFaturas).toBe(reais(220));
  });

  it("CB10, RM13: estorno maior que as compras deixa a fatura negativa e aumenta o saldo", () => {
    const dados = dadosVazios({
      lancamentos: [gasto("2026-10", 100, { forma: CARTAO }), gasto("2026-10", -300, { forma: CARTAO, estorno: true })],
    });
    const [outubro] = projetar(dados).meses;
    expect(outubro.totalFaturas).toBe(reais(-200));
    expect(outubro.saldoFinal).toBe(reais(1200));
  });

  it("RM40: no cartão, o mês da compra padrão é o anterior ao da fatura", () => {
    expect(mesDaCompraPadrao("2026-12")).toBe("2026-11");
    expect(mesDaCompraPadrao("2027-01")).toBe("2026-12");
  });
});

describe("parcelas", () => {
  it("CB2, RM24: os centavos que sobram vão para a primeira parcela", () => {
    expect(dividirEmParcelas(reais(100), 3)).toEqual([3334, 3333, 3333]);
  });

  it("CB3: valor menor que o número de parcelas não quebra", () => {
    expect(dividirEmParcelas(2, 3)).toEqual([2, 0, 0]);
  });

  it("RM23, RM25, RM26: parcelas em faturas seguidas, com número e total", () => {
    const parcelas = gerarParcelas({ valorParcela: reais(25) }, 4, "2026-11");
    expect(parcelas.map((p) => [p.numero, p.total, p.mes, p.valor])).toEqual([
      [1, 4, "2026-11", 2500],
      [2, 4, "2026-12", 2500],
      [3, 4, "2027-01", 2500],
      [4, 4, "2027-02", 2500],
    ]);
  });

  it("CB4, RM27: cancelar mantém só as parcelas pagas", () => {
    const parcelas = gerarParcelas({ valorTotal: reais(400) }, 4, "2026-10").map((p) =>
      p.numero <= 2 ? { ...p, situacao: "paga" as const } : p,
    );
    const cancelada = cancelarParcelamento(compra("ar", parcelas));
    expect(cancelada.parcelas.map((p) => p.numero)).toEqual([1, 2]);
    const meses = projetar(dadosVazios({ comprasParceladas: [cancelada] })).meses;
    expect(meses.map((m) => m.totalFaturas).slice(0, 4)).toEqual([reais(100), reais(100), 0, 0]);
  });

  it("CB13: parcelas além do horizonte não quebram o cálculo", () => {
    const longa = compra("tv", gerarParcelas({ valorTotal: reais(1200) }, 12, "2027-09"));
    const meses = projetar(dadosVazios({ comprasParceladas: [longa] })).meses;
    expect(meses.at(-1)!.mes).toBe("2027-10");
    expect(meses.at(-1)!.totalFaturas).toBe(reais(100));
    expect(meses.at(-1)!.itens[0].parcela).toEqual({ numero: 2, total: 12 });
  });
});

describe("recorrentes", () => {
  const luz = recorrenteDespesa("luz", 100, "2026-10");
  /** Quanto os recorrentes tiraram do saldo num mês. */
  function valorEm(recorrentes: Recorrente[], mes: string) {
    const m = projetar(dadosVazios({ recorrentes })).meses.find((x) => x.mes === mes)!;
    return m.saldoAnterior - m.saldoFinal;
  }

  it("RM17: sem fim, aparece em todos os meses calculados", () => {
    const meses = projetar(dadosVazios({ recorrentes: [luz] })).meses;
    expect(meses.every((m) => m.fixas === reais(100))).toBe(true);
  });

  it("CB5, RM21: encerrado em dez/26, aparece até nov/26; o que já foi pago depois continua", () => {
    const pagaEmJaneiro = marcarOcorrencia(luz, "2027-01", "paga");
    const encerrado = encerrarRecorrente(pagaEmJaneiro, "2026-12");
    const fixas = Object.fromEntries(projetar(dadosVazios({ recorrentes: [encerrado] })).meses.map((m) => [m.mes, m.fixas]));
    expect(fixas["2026-10"]).toBe(reais(100));
    expect(fixas["2026-11"]).toBe(reais(100));
    expect(fixas["2026-12"]).toBe(0);
    expect(fixas["2027-01"]).toBe(reais(100));
    expect(fixas["2027-02"]).toBe(0);
  });

  it("RM18: \"só este mês\" muda só aquela ocorrência", () => {
    const r = mudarSoEsteMes(luz, "2026-11", reais(150));
    expect(valorEm([r], "2026-10")).toBe(reais(100));
    expect(valorEm([r], "2026-11")).toBe(reais(150));
    expect(valorEm([r], "2026-12")).toBe(reais(100));
  });

  it("CB6, RM19: \"deste mês em diante\" divide o molde e mantém as exceções futuras", () => {
    const comExcecao = mudarSoEsteMes(luz, "2026-12", reais(150));
    const moldes = mudarDesteMesEmDiante(comExcecao, "2026-11", { valor: reais(200) }, "luz-2");
    expect(moldes).toHaveLength(2);
    expect(moldes[0].mesFim).toBe("2026-10");
    expect(valorEm(moldes, "2026-10")).toBe(reais(100));
    expect(valorEm(moldes, "2026-11")).toBe(reais(200));
    expect(valorEm(moldes, "2026-12")).toBe(reais(150));
    expect(valorEm(moldes, "2027-01")).toBe(reais(200));
  });

  it("CB6: mudança desde o primeiro mês altera o próprio molde, sem dividir", () => {
    const comExcecao = mudarSoEsteMes(luz, "2026-11", reais(150));
    const moldes = mudarDesteMesEmDiante(comExcecao, "2026-10", { valor: reais(200) }, "luz-2");
    expect(moldes).toHaveLength(1);
    expect(valorEm(moldes, "2026-10")).toBe(reais(200));
    expect(valorEm(moldes, "2026-11")).toBe(reais(150));
  });

  it("RM20: ocorrência paga não muda quando o molde muda", () => {
    const paga = marcarOcorrencia(luz, "2026-11", "paga");
    const moldes = mudarDesteMesEmDiante(paga, "2026-10", { valor: reais(300) }, "luz-2");
    expect(valorEm(moldes, "2026-11")).toBe(reais(100));
    expect(valorEm(moldes, "2026-12")).toBe(reais(300));
  });

  it("RM22: recorrente no cartão entra na fatura daquele cartão", () => {
    const streaming = recorrenteDespesa("streaming", 40, "2026-10", { forma: CARTAO } as Partial<Recorrente>);
    const [outubro] = projetar(dadosVazios({ recorrentes: [streaming] })).meses;
    expect(outubro.faturas).toEqual([{ cartaoId: "c6", total: reais(40), situacao: "aberta" }]);
  });

  it("M7: salário recorrente entra como receita", () => {
    const salario: Recorrente = {
      id: "salario", descricao: "Salário", valor: reais(4000), mesInicio: "2026-10",
      excecoes: [], natureza: "receita", tipoReceita: "salario",
    };
    const meses = projetar(dadosVazios({ recorrentes: [salario] })).meses;
    expect(meses[2].receitas.porTipo.salario).toBe(reais(4000));
    expect(meses[2].saldoFinal).toBe(reais(1000 + 3 * 4000));
  });
});

describe("provisões", () => {
  const ligada = (mes: string) => ({ provisaoId: "mercado", mes });

  it("CB7, RM30: provisão estourada tem restante zero, aviso de excedente e o gasto real inteiro", () => {
    const dados = dadosVazios({
      provisoes: [provisao("mercado", "2026-10", 800)],
      lancamentos: [gasto("2026-10", 500, { provisao: ligada("2026-10") }), gasto("2026-10", 450, { provisao: ligada("2026-10") })],
    });
    const [outubro] = projetar(dados).meses;
    expect(outubro.provisoes[0]).toMatchObject({ abatido: reais(950), restante: 0, excedente: reais(150) });
    expect(outubro.saldoFinal).toBe(reais(50));
  });

  it("CB8, RM28, RM38: a sobra conta no próprio mês e zera quando o mês passa", () => {
    const dados = dadosVazios({
      provisoes: [provisao("mercado", "2026-10", 800)],
      lancamentos: [gasto("2026-10", 650, { provisao: ligada("2026-10") })],
    });
    const noMes = projetar(dados, "2026-10").meses[0];
    expect(noMes.provisoes[0]).toMatchObject({ restante: reais(150), sobra: 0 });
    expect(noMes.saldoFinal).toBe(reais(200));

    const depois = projetar(dados, "2026-11").meses[0];
    expect(depois.provisoes[0]).toMatchObject({ restante: 0, sobra: reais(150) });
    expect(depois.saldoFinal).toBe(reais(350));
  });

  it("CB46, RM53: sem provisões, o restante volta ao saldo; o que já foi abatido continua descontado", () => {
    const dados = dadosVazios({
      provisoes: [provisao("mercado", "2026-10", 500), provisao("lazer", "2026-11", 300)],
      lancamentos: [gasto("2026-10", 200, { provisao: ligada("2026-10") })],
    });
    const projecao = projetar(dados);
    expect(projecao.meses.slice(0, 3).map((m) => m.saldoFinal)).toEqual([reais(500), reais(200), reais(200)]);
    const sem = saldosSemProvisoes(projecao);
    expect(["2026-10", "2026-11", "2026-12"].map((m) => sem.get(m))).toEqual([
      { saldoAnterior: reais(1000), saldoFinal: reais(800) },
      { saldoAnterior: reais(800), saldoFinal: reais(800) },
      { saldoAnterior: reais(800), saldoFinal: reais(800) },
    ]);
    // Num mês que já passou, a sobra já zerou (RM38): os dois saldos são iguais.
    const depois = saldosSemProvisoes(projetar(dados, "2026-11"));
    expect(depois.get("2026-10")?.saldoFinal).toBe(reais(800));
    expect(projetar(dados, "2026-11").meses[0].saldoFinal).toBe(reais(800));
  });

  it("CB9, RM41: estorno ligado à provisão devolve valor ao restante", () => {
    const dados = dadosVazios({
      provisoes: [provisao("mercado", "2026-10", 800)],
      lancamentos: [
        gasto("2026-10", 200, { provisao: ligada("2026-10") }),
        gasto("2026-10", -50, { estorno: true, provisao: ligada("2026-10") }),
      ],
    });
    const [outubro] = projetar(dados).meses;
    expect(outubro.provisoes[0]).toMatchObject({ abatido: reais(150), restante: reais(650) });
    expect(outubro.saldoFinal).toBe(reais(200));
  });

  it("CB16, RM39: compra no cartão em nov abate a provisão de nov e entra na fatura de dez", () => {
    const dados = dadosVazios({
      provisoes: [provisao("mercado", "2026-11", 800)],
      lancamentos: [gasto("2026-12", 300, { forma: CARTAO, provisao: ligada("2026-11") })],
    });
    const s = valoresPorMes(dados, "2026-10");
    expect(s["2026-11"]).toBe(reais(500));
    expect(s["2026-12"]).toBe(reais(200)); // R$ 800 descontados nos dois meses
  });

  it("CB17, RM38: depois que nov passa, só o gasto real conta", () => {
    const dados = dadosVazios({
      provisoes: [provisao("mercado", "2026-11", 800)],
      lancamentos: [gasto("2026-12", 300, { forma: CARTAO, provisao: ligada("2026-11") })],
    });
    const s = valoresPorMes(dados, "2026-12");
    expect(s["2026-11"]).toBe(reais(1000));
    expect(s["2026-12"]).toBe(reais(700));
  });

  it("CB21: débito e cartão do mesmo mês abatem a mesma provisão", () => {
    const dados = dadosVazios({
      provisoes: [provisao("mercado", "2026-11", 800)],
      lancamentos: [
        gasto("2026-11", 200, { provisao: ligada("2026-11") }),
        gasto("2026-12", 300, { forma: CARTAO, provisao: ligada("2026-11") }),
      ],
    });
    const meses = projetar(dados).meses;
    expect(meses[1].provisoes[0]).toMatchObject({ abatido: reais(500), restante: reais(300) });
    expect(meses[1].saldoFinal).toBe(reais(500));
    expect(meses[2].saldoFinal).toBe(reais(200));
  });

  it("RM32: provisão que se repete tem estimado e abatido próprios em cada mês", () => {
    const dados = dadosVazios({
      provisoes: [provisao("mercado", "2026-10", 800, { mesFim: undefined, excecoes: [{ mes: "2026-12", estimado: reais(1000) }] })],
      lancamentos: [gasto("2026-11", 300, { provisao: ligada("2026-11") })],
    });
    const meses = projetar(dados).meses;
    expect(meses.slice(0, 4).map((m) => m.provisoes[0].restante)).toEqual([reais(800), reais(500), reais(1000), reais(800)]);
  });

  it("CB22, RM46: sem provisão da categoria, a sugestão é a provisão geral", () => {
    const provisoes = [
      provisao("mercado", "2026-11", 800, { categoriaId: "mercado" }),
      provisao("geral", "2026-11", 500),
    ];
    expect(sugerirProvisao(provisoes, "2026-11", "mercado")?.id).toBe("mercado");
    expect(sugerirProvisao(provisoes, "2026-11", "lazer")?.id).toBe("geral");
    expect(sugerirProvisao(provisoes, "2026-11")?.id).toBe("geral");
    expect(sugerirProvisao(provisoes, "2026-12", "mercado")).toBeUndefined();
  });

  it("CB28, RM46: ao lançar, vem a provisão da categoria, depois a de nome parecido, depois a geral única", () => {
    const mercado = { id: "mercado", nome: "Mercado", categoriaId: "cat-mercado" };
    const teto = { id: "teto", nome: "Teto do cartão", categoriaId: null };
    expect(escolherProvisaoParaAbater([mercado, teto], { descricao: "Compras", categoriaId: "cat-mercado" })?.id).toBe("mercado");
    expect(escolherProvisaoParaAbater([mercado, teto], { descricao: "Mercado Beppler" })?.id).toBe("mercado");
    expect(escolherProvisaoParaAbater([mercado, teto], { descricao: "Farmácia", categoriaId: "cat-saude" })?.id).toBe("teto");
    expect(escolherProvisaoParaAbater([mercado], { descricao: "Farmácia" })).toBeUndefined();
  });

  it("CB29, RM46: duas provisões gerais no mês não são escolhidas sozinhas; encerrada fica de fora", () => {
    const a = { id: "a", nome: "Teto", categoriaId: null };
    const b = { id: "b", nome: "Extras", categoriaId: null };
    expect(escolherProvisaoParaAbater([a, b], { descricao: "Farmácia" })).toBeUndefined();
    expect(escolherProvisaoParaAbater([a, { ...b, encerrada: true }], { descricao: "Farmácia" })?.id).toBe("a");
    expect(escolherProvisaoParaAbater([{ ...a, encerrada: true }], { descricao: "Teto" })).toBeUndefined();
  });
});

describe("simulação", () => {
  const compraNoCartao = { descricao: "notebook", valor: reais(1200), forma: CARTAO, mes: "2026-11", parcelas: 4 };

  it("CB12, RM33, RM34: compara sem e com a compra, sem mudar os dados reais", () => {
    const dados = dadosVazios();
    const copia = structuredClone(dados);
    const resultado = simular(dados, compraNoCartao, { mesAtual: "2026-10" });
    expect(dados).toEqual(copia);
    expect(resultado.meses.slice(0, 6).map((m) => m.diferenca)).toEqual([0, reais(-300), reais(-600), reais(-900), reais(-1200), reais(-1200)]);
    // R$ 1.000 − 4 × R$ 300: o saldo fica em −R$ 200 a partir de fev/27.
    expect(resultado.mesesQueFicamNegativos).toEqual(
      ["2027-02", "2027-03", "2027-04", "2027-05", "2027-06", "2027-07", "2027-08", "2027-09", "2027-10"],
    );
  });

  it("CB12, RM35: depois de efetivar, a projeção real é igual à simulada", () => {
    const dados = dadosVazios();
    const simulada = simular(dados, compraNoCartao, { mesAtual: "2026-10" });
    const efetivada = aplicarEfetivacao(dados, efetivarSimulacao(compraNoCartao, "notebook"));
    const real = projetar(efetivada);
    expect(real.meses.map((m) => m.saldoFinal)).toEqual(simulada.meses.map((m) => m.saldoCom));
  });

  const cenario = [
    { descricao: "mercado a mais", valor: reais(400), forma: DEBITO, mes: "2026-10" },
    { descricao: "shopee", valor: reais(350), forma: CARTAO, mes: "2026-11" },
    { descricao: "airbnb", valor: reais(1200), forma: CARTAO, mes: "2026-12", parcelas: 4 },
  ];

  it("CB43, RM33: um cenário soma o efeito de cada gasto; desligar um tira só o efeito dele", () => {
    const dados = dadosVazios({ saldoInicial: reais(5000) });
    const opcoes = { mesAtual: "2026-10" };
    const juntos = simular(dados, cenario, opcoes);
    const sozinhos = cenario.map((g) => simular(dados, g, opcoes));
    juntos.meses.forEach((m, i) => expect(m.diferenca).toBe(sozinhos.reduce((soma, r) => soma + r.meses[i].diferenca, 0)));
    expect(juntos.meses.slice(0, 5).map((m) => m.diferenca)).toEqual([reais(-400), reais(-750), reais(-1050), reais(-1350), reais(-1650)]);

    const semShopee = simular(dados, [cenario[0], cenario[2]], opcoes);
    semShopee.meses.forEach((m, i) => expect(m.diferenca).toBe(juntos.meses[i].diferenca - sozinhos[1].meses[i].diferenca));
    // Um cenário vazio não muda nada.
    expect(simular(dados, [], opcoes).meses.every((m) => m.diferenca === 0)).toBe(true);
  });

  it("CB44, RM35: efetivar um gasto do cenário; o real com o resto simulado é igual ao 'com' de antes", () => {
    const dados = dadosVazios({ saldoInicial: reais(5000) });
    const opcoes = { mesAtual: "2026-10" };
    const antes = simular(dados, [cenario[1], cenario[2]], opcoes);
    const real = aplicarEfetivacao(dados, efetivarSimulacao(cenario[2], "airbnb"));
    const depois = simular(real, [cenario[1]], opcoes);
    expect(depois.meses.map((m) => m.saldoCom)).toEqual(antes.meses.map((m) => m.saldoCom));
    expect(projetar(real).meses.map((m) => m.saldoFinal)).toEqual(depois.meses.map((m) => m.saldoSem));
  });

  it("aponta os meses que ficam negativos por causa da compra", () => {
    const dados = dadosVazios({ saldoInicial: reais(500) });
    const resultado = simular(dados, { descricao: "tv", valor: reais(800), forma: CARTAO, mes: "2026-12" }, { mesAtual: "2026-10" });
    expect(resultado.mesesQueFicamNegativos[0]).toBe("2026-12");
  });
});

describe("conferência e ajustes", () => {
  it("CB18, RM42: o saldo realizado conta só o recebido e o pago, sem provisões", () => {
    const dados = dadosVazios({
      receitas: [{ id: "s", tipo: "salario", valor: reais(500), mes: "2026-10", situacao: "recebida" }],
      lancamentos: [gasto("2026-10", 100, { forma: FIXA, situacao: "paga" }), gasto("2026-10", 200)],
      provisoes: [provisao("mercado", "2026-10", 300)],
    });
    const [outubro] = projetar(dados).meses;
    expect(outubro.saldoRealizado).toBe(reais(1400));
    expect(outubro.saldoFinal).toBe(reais(900));
  });

  it("CB14, RM36: ajuste com sinal entra no saldo do mês", () => {
    const dados = dadosVazios({ ajustes: [{ id: "a", mes: "2026-10", valor: -595, motivo: "diferença na conferência" }] });
    expect(saldo(dados, "2026-10")).toBe(reais(1000) - 595);
  });

  it("RM36: ajuste sem motivo é recusado", () => {
    const dados = dadosVazios({ ajustes: [{ id: "a", mes: "2026-10", valor: 100, motivo: "  " }] });
    expect(() => projetar(dados)).toThrow(ErroDadosMotor);
  });

  it("CB19, RM43: previsto num mês passado continua contando e aparece na lista de avisos", () => {
    const dados = dadosVazios({
      mesInicio: "2026-09",
      recebimentosPJ: [{ id: "pj-set", descricao: "cliente A", valor: reais(800), mes: "2026-09", situacao: "prevista" }],
    });
    const projecao = projetar(dados, "2026-10");
    expect(projecao.meses[0].receitas.porTipo.pj).toBe(reais(800));
    expect(projecao.previstosEmMesesPassados.map((i) => i.id)).toEqual(["pj-set"]);
  });
});

describe("primeiro mês (saldo de hoje)", () => {
  it("CB20, RM45: o que já saiu antes do início aparece, mas não conta", () => {
    const luz = mudarSoEsteMes(recorrenteDespesa("luz", 80, "2026-10"), "2026-10", reais(80));
    luz.excecoes[0].jaNoSaldoInicial = true;
    const ar = compra("ar", [
      { numero: 2, total: 4, mes: "2026-10", valor: reais(100), situacao: "paga", jaNoSaldoInicial: true },
      { numero: 3, total: 4, mes: "2026-11", valor: reais(100), situacao: "prevista" },
      { numero: 4, total: 4, mes: "2026-12", valor: reais(100), situacao: "prevista" },
    ]);
    const [outubro, novembro] = projetar(dadosVazios({ recorrentes: [luz], comprasParceladas: [ar] })).meses;
    expect(outubro.itens).toHaveLength(2);
    expect(outubro.saldoFinal).toBe(reais(1000));
    expect(outubro.saldoRealizado).toBe(reais(1000));
    expect(novembro.saldoFinal).toBe(reais(820));
  });

  it("CB47, RM45: despesa avulsa e salário do mês de início marcados (importação do extrato) aparecem, mas não contam", () => {
    const mercado = gasto("2026-10", 300, { situacao: "paga", jaNoSaldoInicial: true });
    const receita: Recorrente = { id: "salario", descricao: "Salário", valor: reais(5000), mesInicio: "2026-10", excecoes: [], natureza: "receita", tipoReceita: "salario" };
    const salario = mudarSoEsteMes(receita, "2026-10", reais(5000));
    salario.excecoes[0].jaNoSaldoInicial = true;
    // A reserva do mês de início nasce só com o restante (média de R$ 800 menos os R$ 300 já gastos).
    const reserva = provisao("mercado", "2026-10", 500, { mesFim: undefined });
    const [outubro, novembro] = projetar(dadosVazios({ lancamentos: [mercado], recorrentes: [salario], provisoes: [reserva] })).meses;
    expect(outubro.itens.some((i) => i.id === mercado.id && i.jaNoSaldoInicial)).toBe(true);
    expect(outubro.saldoFinal).toBe(reais(500));
    expect(outubro.saldoRealizado).toBe(reais(1000));
    expect(novembro.saldoFinal).toBe(reais(500 + 5000 - 500));
  });

  it("RM45: \"já no saldo inicial\" fora do mês de início é recusado", () => {
    const dados = dadosVazios({ lancamentos: [gasto("2026-11", 10, { jaNoSaldoInicial: true })] });
    expect(() => projetar(dados)).toThrow(ErroDadosMotor);
  });

  it("nada pode estar antes do mês de início", () => {
    const dados = dadosVazios({ lancamentos: [gasto("2026-09", 10)] });
    expect(() => projetar(dados)).toThrow(/antes do mês de início/);
  });
});

describe("validação e precisão", () => {
  it("RM1: valor que não é inteiro de centavos é recusado", () => {
    const dados = dadosVazios({ lancamentos: [gasto("2026-10", 0, { valor: 10.5 })] });
    expect(() => projetar(dados)).toThrow(ErroDadosMotor);
  });

  it("RM2: mês fora do formato AAAA-MM é recusado", () => {
    expect(() => projetar(dadosVazios({ mesInicio: "2026-13" }))).toThrow(ErroDadosMotor);
    expect(() => projetar(dadosVazios({ lancamentos: [gasto("26-10", 10)] }))).toThrow(ErroDadosMotor);
  });

  it("RM31: gasto ligado a uma provisão que não existe é recusado", () => {
    const dados = dadosVazios({ lancamentos: [gasto("2026-10", 10, { provisao: { provisaoId: "x", mes: "2026-10" } })] });
    expect(() => projetar(dados)).toThrow(ErroDadosMotor);
  });

  it("CB15: R$ 10 milhões por mês em 24 meses, sem perder precisão", () => {
    const dez_milhoes = reais(10_000_000);
    const dados = dadosVazios({
      saldoInicial: 0,
      receitas: Array.from({ length: 24 }, (_, i) => ({
        id: `r${i}`, tipo: "salario" as const, valor: dez_milhoes + 1,
        mes: projetar(dadosVazios(), "2026-10", 24).meses[i].mes, situacao: "prevista" as const,
      })),
    });
    const meses = projetar(dados, "2026-10", 24).meses;
    expect(meses[23].saldoFinal).toBe(24 * (dez_milhoes + 1));
  });

  it("CB15: soma além do limite seguro falha em vez de arredondar", () => {
    expect(() => somar([Number.MAX_SAFE_INTEGER, 1])).toThrow(ErroDadosMotor);
  });
});
