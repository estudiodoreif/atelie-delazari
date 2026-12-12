/**
 * O cenário do Simular fica neste navegador até cada gasto ser lançado ou excluído (faixa E16).
 * Um cenário tem um ou mais gastos hipotéticos, cada um ligado ou desligado (RM33).
 */
export type GastoSimulado = {
  id: string;
  descricao: string;
  /** Em centavos; parcelado, o total. Zero enquanto a pessoa apaga o valor para digitar outro (fica fora da conta). */
  valor: number;
  /** "debito", "fixa" ou o id do cartão. */
  forma: string;
  parcelas: number;
  dataCompra: string;
  /** O mês escolhido à mão (mesTocado); senão, vem da data e do cartão. */
  mes: string;
  mesTocado: boolean;
  /** Desligado: continua na lista, mas fica fora da conta. */
  ligado: boolean;
};

export type Cenario = { gastos: GastoSimulado[] };

const CHAVE = "simulacao-aberta";
export const EVENTO_SIMULACAO = "simulacao-mudou";

/** Formato antigo, de uma compra só (antes de 07/10/2026): vira um cenário com um gasto. */
type SimulacaoAntiga = { descricao?: string; valor?: number | null; forma?: string; parcelas?: number; dataCompra?: string; mes?: string; mesTocado?: boolean };

export function lerCenario(): Cenario | null {
  try {
    const bruto = localStorage.getItem(CHAVE);
    if (!bruto) return null;
    const dados = JSON.parse(bruto) as Cenario | SimulacaoAntiga;
    if ("gastos" in dados && Array.isArray(dados.gastos)) return dados.gastos.length ? dados : null;
    const antiga = dados as SimulacaoAntiga;
    if (!antiga.valor || !antiga.dataCompra || !antiga.mes) return null;
    return {
      gastos: [
        {
          id: "antigo",
          descricao: antiga.descricao || "Compra",
          valor: antiga.valor,
          forma: antiga.forma ?? "debito",
          parcelas: antiga.parcelas ?? 1,
          dataCompra: antiga.dataCompra,
          mes: antiga.mes,
          mesTocado: Boolean(antiga.mesTocado),
          ligado: true,
        },
      ],
    };
  } catch {
    return null;
  }
}

export function guardarCenario(c: Cenario | null) {
  try {
    if (c && c.gastos.length) localStorage.setItem(CHAVE, JSON.stringify(c));
    else localStorage.removeItem(CHAVE);
    window.dispatchEvent(new Event(EVENTO_SIMULACAO));
  } catch {
    // Sem armazenamento (janela privada): o cenário só não fica guardado.
  }
}
