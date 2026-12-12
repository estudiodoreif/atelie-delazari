import { mesNoIntervalo, type DadosMotor, type Mes } from "@/painel/dinheiro/motor";

/**
 * Uma conta que se repete, excluída de um mês ("Excluir só deste mês"). Fica à vista onde a conta estaria, no bloco do
 * mês e na célula da Projeção, para poder devolver (pedido de 09/10/2026: antes só aparecia no fim do mês).
 */
export type Excluida = {
  recorrenteId: string;
  mes: Mes;
  descricao: string;
  /** O valor do molde, o que voltaria. */
  valor: number;
  grupo: "receita" | "fixa" | "debito" | "cartao";
  cartaoId?: string;
};

export function ocorrenciasExcluidas(dados: DadosMotor, meses: Mes[]): Excluida[] {
  return dados.recorrentes.flatMap((r) =>
    r.excecoes
      .filter((e) => e.removida && meses.includes(e.mes) && mesNoIntervalo(e.mes, r.mesInicio, r.mesFim))
      .map((e): Excluida => {
        const base = { recorrenteId: r.id, mes: e.mes, descricao: r.descricao, valor: r.valor };
        if (r.natureza === "receita") return { ...base, grupo: "receita" };
        return r.forma.tipo === "cartao" ? { ...base, grupo: "cartao", cartaoId: r.forma.cartaoId } : { ...base, grupo: r.forma.tipo };
      }),
  );
}
