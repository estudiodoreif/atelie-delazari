import { describe, expect, it } from "vitest";
import { diaDaSemana, diaDeHoje, diasQueFaltamNoMes, formatarResumido, ultimoDiaDoMes } from "../formato";

describe("dias do mês (RM52)", () => {
  it("conta hoje e acerta fevereiro e meses de 30 dias", () => {
    expect(diasQueFaltamNoMes("2026-10-06")).toBe(26);
    expect(diasQueFaltamNoMes("2026-10-31")).toBe(1);
    expect(diasQueFaltamNoMes("2028-02-01")).toBe(29);
    expect(ultimoDiaDoMes("2026-11")).toBe("30/11");
    expect(ultimoDiaDoMes("2027-02")).toBe("28/02");
  });
});

describe("dia de hoje no Início", () => {
  it("dia da semana e data curta", () => {
    expect(diaDeHoje("2026-10-06")).toBe("terça, 6 de outubro");
    expect(diaDeHoje("2026-11-01")).toBe("domingo, 1 de novembro");
    expect(diaDaSemana("2026-10-09")).toBe("sexta");
    expect(diaDaSemana("2026-10-10")).toBe("sábado");
  });
});

describe("valor resumido das barras do Início", () => {
  it("reais até mil, mil com uma casa até 10, depois mil inteiro e milhão", () => {
    expect(formatarResumido(34000)).toBe("340");
    expect(formatarResumido(-34000)).toBe("−340");
    expect(formatarResumido(-10)).toBe("0");
    expect(formatarResumido(99_960)).toBe("1 mil");
    expect(formatarResumido(210_000)).toBe("2,1 mil");
    expect(formatarResumido(461_075)).toBe("4,6 mil");
    expect(formatarResumido(1_071_255)).toBe("11 mil");
    expect(formatarResumido(-1_071_255)).toBe("−11 mil");
    expect(formatarResumido(123_456_789)).toBe("1,2 mi");
  });
});
