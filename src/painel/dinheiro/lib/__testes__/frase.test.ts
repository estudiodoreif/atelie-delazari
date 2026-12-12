import { describe, expect, it } from "vitest";
import { lerFrase, lerValor, type FraseLida } from "../frase";

// Hoje é terça, 6 de outubro de 2026.
const ctx = {
  hoje: "2026-10-06",
  cartoes: [
    { id: "c6", nome: "C6" },
    { id: "nu", nome: "Nubank" },
    { id: "itau", nome: "Itaú Black" },
  ],
  clientesPJ: ["Estúdio Norte"],
};

describe("leitor de frases: valores", () => {
  it.each([
    ["87,50", 8750],
    ["87.50", 8750],
    ["1.234,56", 123456],
    ["1234", 123400],
    ["1.234", 123400],
    ["R$23", 2300],
    ["0,5", 50],
    ["12/10", undefined],
    ["10x", undefined],
  ])("%s → %s", (texto, centavos) => {
    expect(lerValor(texto.toLowerCase())).toBe(centavos);
  });
});

const casos: [string, Partial<FraseLida>][] = [
  ["mercado 87,50 c6 ontem", { tipo: "despesa", descricao: "Mercado", valor: 8750, forma: "c6", data: "2026-10-05", dataDaFrase: true }],
  ["uber 23", { descricao: "Uber", valor: 2300, forma: undefined, data: "2026-10-06", dataDaFrase: false }],
  ["Farmácia R$ 45,90 no débito", { descricao: "Farmácia", valor: 4590, forma: "debito" }],
  ["padaria 12 pix hoje", { descricao: "Padaria", valor: 1200, forma: "debito", data: "2026-10-06" }],
  ["notebook 4000 10x nubank", { descricao: "Notebook", valor: 400000, parcelas: 10, valorEhParcela: undefined, forma: "nu" }],
  ["geladeira 10x de 400 no nubank", { descricao: "Geladeira", valor: 40000, parcelas: 10, valorEhParcela: true, forma: "nu" }],
  ["curso em 6 vezes 1200 itau black", { descricao: "Curso", valor: 120000, parcelas: 6, forma: "itau" }],
  ["tênis 300 NUBANK anteontem", { descricao: "Tênis", valor: 30000, forma: "nu", data: "2026-10-04" }],
  ["cinema 60 sexta", { descricao: "Cinema", data: "2026-10-02" }],
  ["almoço 35 terça", { descricao: "Almoço", data: "2026-10-06" }],
  ["gasolina 200 dia 3", { descricao: "Gasolina", data: "2026-10-03" }],
  ["dentista 250 dia 20", { descricao: "Dentista", data: "2026-09-20" }],
  ["presente 80 12/10", { descricao: "Presente", data: "2026-10-12" }],
  ["recebi 500 do joão", { tipo: "receita", tipoReceita: "outras", descricao: "João", valor: 50000 }],
  ["salário 4200", { tipo: "receita", tipoReceita: "salario", descricao: "Salário", valor: 420000 }],
  ["freela site 1500", { tipo: "pj", descricao: "Site", valor: 150000 }],
  ["estúdio norte 2000 dia 10", { tipo: "pj", descricao: "Estúdio norte", valor: 200000, data: "2026-09-10" }],
  ["estorno camiseta 59,90 c6", { estorno: true, descricao: "Camiseta", valor: 5990, forma: "c6" }],
  ["mercado 87 e farmácia 30", { duasCompras: true, valor: 8700 }],
  ["mercado", { descricao: "Mercado", valor: undefined }],
  ["99 15", { descricao: undefined, duasCompras: true }],
];

describe("leitor de frases", () => {
  // Campo a campo: um esperado `undefined` quer dizer "a frase não disse isso".
  const conferir = (lida: FraseLida, esperado: Partial<FraseLida>) => {
    for (const [campo, valor] of Object.entries(esperado)) expect(lida[campo as keyof FraseLida], campo).toEqual(valor);
  };

  it.each(casos)("%s", (frase, esperado) => {
    conferir(lerFrase(frase, ctx), esperado);
  });

  it("frase vazia não quebra", () => {
    conferir(lerFrase("   ", ctx), { tipo: "despesa", descricao: undefined, valor: undefined, data: ctx.hoje });
  });
});

describe("leitor de frases: mês pelo nome (planejar, cenário do Simular)", () => {
  it("o próximo mês com esse nome, no dia 1; o mês atual fica com hoje", () => {
    const airbnb = lerFrase("airbnb 1200 4x nubank em dezembro", ctx);
    expect(airbnb).toMatchObject({ descricao: "Airbnb", valor: 120000, parcelas: 4, forma: "nu", data: "2026-12-01", dataDaFrase: true });
    expect(lerFrase("ipva 900 em janeiro", ctx)).toMatchObject({ descricao: "Ipva", data: "2027-01-01" });
    expect(lerFrase("mercado 400 outubro", ctx)).toMatchObject({ descricao: "Mercado", data: "2026-10-06" });
    expect(lerFrase("presente 200 em março", ctx)).toMatchObject({ descricao: "Presente", data: "2027-03-01" });
  });

  it("a abreviação só vale depois de em, pra, para ou no", () => {
    expect(lerFrase("shopee 350 em nov", ctx)).toMatchObject({ descricao: "Shopee", data: "2026-11-01" });
    expect(lerFrase("mar azul 30", ctx)).toMatchObject({ descricao: "Mar azul", data: "2026-10-06", dataDaFrase: false });
  });
});
