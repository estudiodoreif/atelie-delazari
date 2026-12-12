import { describe, expect, it } from "vitest";
import { corDaCategoria, COR_SEM_CATEGORIA, normalizarDescricao, sugerirCategoriaPorRegra } from "../categorias";

describe("categorias (M9)", () => {
  it.each([
    ["POSTO", "Transporte"],
    ["Mercado Beppler", "Mercado"],
    ["MERC. LIVRE", "Compras e lazer"],
    ["SHOPEE (AR)", "Compras e lazer"],
    ["Clinica Veterinária", "Pets"],
    ["RAÇÃO", "Pets"],
    ["Farmácia Tunisia", "Saúde"],
    ["SPOTIFY", "Assinaturas"],
    ["Conta Vivo", "Casa e contas"],
    ["DAS MEI", "Impostos e taxas"],
    ["Invest C6", "Investimento"],
    ["GOKU SUSHI", "Alimentação fora"],
  ])("%s → %s", (descricao, categoria) => {
    expect(sugerirCategoriaPorRegra(descricao)).toBe(categoria);
  });

  it("sem acerto, não sugere", () => {
    expect(sugerirCategoriaPorRegra("BEPPLER")).toBeUndefined();
    expect(sugerirCategoriaPorRegra("PIX MAE")).toBeUndefined();
  });

  it("normaliza acentos, pontuação e complementos entre parênteses", () => {
    expect(normalizarDescricao("  Ração (Zion) ")).toBe("RACAO");
    expect(normalizarDescricao("R&A MECAN.")).toBe("R A MECAN");
  });

  it("cor fixa por categoria; sem cor, cinza", () => {
    expect(corDaCategoria(1)).toBe("#2a78d6");
    expect(corDaCategoria(null)).toBe(COR_SEM_CATEGORIA);
    expect(corDaCategoria(9)).toBe(COR_SEM_CATEGORIA);
  });
});
