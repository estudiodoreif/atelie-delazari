import type { Centavos } from "./dinheiro";

// Investimentos (29/11/2026): o valor de cada investimento, calculado dos movimentos e das séries diárias do Banco
// Central. Puro como o resto do motor: as séries e o dia da avaliação chegam de fora.
//
// Renda fixa no CDI (o CDB): cada aplicação é um lote que rende, a cada dia útil d com aplicação <= d < dia da
// avaliação, o fator 1 + CDI(d) × percentual (o CDI do Banco Central já vem em % ao dia). Resgate sai dos lotes mais
// antigos primeiro. Acerto põe o saldo bruto real do banco no lugar do estimado, proporcional entre os lotes. O líquido
// desconta, lote a lote, o IOF (só nos 30 primeiros dias) e o IR regressivo (22,5% até 180 dias, 15% depois de 720).
//
// Dólar: a quantidade e o custo em reais. Venda tira o custo médio da parte vendida. Acerto corrige a quantidade
// (taxas da conta, por exemplo) sem mudar o custo. O valor é a quantidade pela cotação de venda do dia.

export type TipoInvestimento = "cdi" | "dolar";
export type TipoMovimento = "aplicacao" | "resgate" | "acerto";

export interface MovimentoCarteira {
  tipo: TipoMovimento;
  /** "AAAA-MM-DD". */
  data: string;
  /** Em centavos de real. */
  valor: Centavos;
  /** Só no dólar: centavos de dólar. */
  quantidade?: number | null;
}

export interface PontoDaSerie {
  data: string;
  valor: number;
}

const DIA = 86_400_000;
const emUtc = (data: string) => Date.UTC(Number(data.slice(0, 4)), Number(data.slice(5, 7)) - 1, Number(data.slice(8, 10)));

export function somarDias(data: string, dias: number): string {
  return new Date(emUtc(data) + dias * DIA).toISOString().slice(0, 10);
}

/** Dias corridos de `de` até `ate`. */
export function diasEntre(de: string, ate: string): number {
  return Math.round((emUtc(ate) - emUtc(de)) / DIA);
}

/** IOF sobre o rendimento, do 1º ao 29º dia (Decreto 6.306, anexo). Do 30º em diante, zero. */
const IOF_REGRESSIVO = [96, 93, 90, 86, 83, 80, 76, 73, 70, 66, 63, 60, 56, 53, 50, 46, 43, 40, 36, 33, 30, 26, 23, 20, 16, 13, 10, 6, 3];

export function aliquotaIOF(dias: number): number {
  if (dias >= 30) return 0;
  if (dias < 1) return 1;
  return IOF_REGRESSIVO[dias - 1] / 100;
}

export function aliquotaIR(dias: number): number {
  if (dias <= 180) return 0.225;
  if (dias <= 360) return 0.2;
  if (dias <= 720) return 0.175;
  return 0.15;
}

const porData = <T extends { data: string }>(a: T, b: T) => (a.data < b.data ? -1 : a.data > b.data ? 1 : 0);

export interface AvaliacaoCdi {
  /** O que ainda está aplicado, sem rendimento (o principal dos lotes que restam). */
  aplicado: Centavos;
  bruto: Centavos;
  rendimento: Centavos;
  iof: Centavos;
  ir: Centavos;
  liquido: Centavos;
  /** A alíquota de IR do lote com mais dinheiro, para dizer "IR de 17,5%". */
  aliquotaIR: number | null;
}

interface Lote {
  data: string;
  principal: number;
  valor: number;
}

/**
 * Valor de uma renda fixa no CDI no dia `ate`. `percentual` em centésimos de ponto (10200 = 102% do CDI);
 * `cdi` em ordem de data. Movimentos depois de `ate` não contam.
 */
export function avaliarCdi(movimentos: MovimentoCarteira[], cdi: PontoDaSerie[], percentual: number, ate: string): AvaliacaoCdi {
  const fator = percentual / 10_000;
  const movs = movimentos.filter((m) => m.data <= ate).sort(porData);
  const lotes: Lote[] = [];
  let i = 0;
  let j = 0;
  if (movs.length) while (j < cdi.length && cdi[j].data < movs[0].data) j++;

  while (i < movs.length || (j < cdi.length && cdi[j].data < ate)) {
    const proximoMov = i < movs.length ? movs[i].data : null;
    const proximoCdi = j < cdi.length && cdi[j].data < ate ? cdi[j].data : null;
    const dia = proximoMov && (!proximoCdi || proximoMov <= proximoCdi) ? proximoMov : proximoCdi!;
    // Os movimentos do dia entram antes do rendimento do dia: aplicado hoje já rende o CDI de hoje.
    while (i < movs.length && movs[i].data === dia) aplicar(lotes, movs[i++]);
    if (proximoCdi === dia) {
      const taxa = 1 + (cdi[j].valor / 100) * fator;
      for (const lote of lotes) lote.valor *= taxa;
      j++;
    }
  }

  let aplicado = 0;
  let bruto = 0;
  let iof = 0;
  let ir = 0;
  let maior: Lote | null = null;
  for (const lote of lotes) {
    const dias = diasEntre(lote.data, ate);
    const ganho = Math.max(0, lote.valor - lote.principal);
    const iofDoLote = ganho * aliquotaIOF(dias);
    aplicado += lote.principal;
    bruto += lote.valor;
    iof += iofDoLote;
    ir += (ganho - iofDoLote) * aliquotaIR(dias);
    if (!maior || lote.valor > maior.valor) maior = lote;
  }
  const r = (v: number) => Math.round(v);
  return {
    aplicado: r(aplicado),
    bruto: r(bruto),
    rendimento: r(bruto) - r(aplicado),
    iof: r(iof),
    ir: r(ir),
    liquido: r(bruto) - r(iof) - r(ir),
    aliquotaIR: maior ? aliquotaIR(diasEntre(maior.data, ate)) : null,
  };
}

function aplicar(lotes: Lote[], m: MovimentoCarteira) {
  if (m.tipo === "aplicacao") {
    if (m.valor > 0) lotes.push({ data: m.data, principal: m.valor, valor: m.valor });
    return;
  }
  if (m.tipo === "resgate") {
    let falta = m.valor;
    while (falta > 0 && lotes.length) {
      const lote = lotes[0];
      if (lote.valor <= falta + 0.5) {
        falta -= lote.valor;
        lotes.shift();
      } else {
        lote.principal *= 1 - falta / lote.valor;
        lote.valor -= falta;
        falta = 0;
      }
    }
    return;
  }
  // Acerto: o saldo real do banco nesse dia. Sem lotes, vira um lote novo (um investimento que já existia).
  const total = lotes.reduce((s, l) => s + l.valor, 0);
  if (total > 0) {
    const ajuste = m.valor / total;
    for (const lote of lotes) lote.valor *= ajuste;
    if (m.valor === 0) lotes.length = 0;
  } else if (m.valor > 0) {
    lotes.push({ data: m.data, principal: m.valor, valor: m.valor });
  }
}

export interface AvaliacaoDolar {
  /** Centavos de dólar. */
  quantidade: number;
  /** O custo, em reais, dos dólares que restam. */
  aplicado: Centavos;
  bruto: Centavos;
  rendimento: Centavos;
  /** Reais por dólar: o que cada dólar custou, em média. */
  precoMedio: number | null;
  cotacao: number | null;
  dataCotacao: string | null;
}

/** A última cotação até o dia `ate` (a série em ordem de data). */
export function cotacaoAte(serie: PontoDaSerie[], ate: string): PontoDaSerie | null {
  let achado: PontoDaSerie | null = null;
  for (const ponto of serie) {
    if (ponto.data > ate) break;
    achado = ponto;
  }
  return achado;
}

export function avaliarDolar(movimentos: MovimentoCarteira[], dolar: PontoDaSerie[], ate: string): AvaliacaoDolar {
  let quantidade = 0;
  let custo = 0;
  for (const m of movimentos.filter((x) => x.data <= ate).sort(porData)) {
    const q = m.quantidade ?? 0;
    if (m.tipo === "aplicacao") {
      quantidade += q;
      custo += m.valor;
    } else if (m.tipo === "resgate") {
      const vendida = Math.min(q, quantidade);
      if (quantidade > 0) custo -= custo * (vendida / quantidade);
      quantidade -= vendida;
    } else {
      // Acerto: a quantidade real. Sem dólares antes, o valor informado é o custo deles.
      if (quantidade === 0) custo = m.valor;
      quantidade = q;
      if (quantidade === 0) custo = 0;
    }
  }
  const cotacao = cotacaoAte(dolar, ate);
  const aplicado = Math.round(custo);
  const bruto = cotacao ? Math.round(quantidade * cotacao.valor) : aplicado;
  return {
    quantidade,
    aplicado,
    bruto,
    rendimento: bruto - aplicado,
    precoMedio: quantidade > 0 ? custo / quantidade : null,
    cotacao: cotacao?.valor ?? null,
    dataCotacao: cotacao?.data ?? null,
  };
}

/** Quanto entrou (aplicações) menos o que saiu (resgates), em reais, com `de` < data <= `ate`. Acerto não é fluxo. */
export function fluxoNoPeriodo(movimentos: MovimentoCarteira[], de: string, ate: string): Centavos {
  let soma = 0;
  for (const m of movimentos) {
    if (m.data <= de || m.data > ate) continue;
    if (m.tipo === "aplicacao") soma += m.valor;
    else if (m.tipo === "resgate") soma -= m.valor;
  }
  return soma;
}

/**
 * Os pontos do gráfico: o último dia de cada mês, desde o mês do primeiro movimento até o mês de `hoje` (que fica com
 * o próprio `hoje`), no máximo os últimos `maximo` meses.
 */
export function fechamentosDosMeses(primeiraData: string, hoje: string, maximo = 12): { mes: string; data: string }[] {
  const pontos: { mes: string; data: string }[] = [];
  let ano = Number(primeiraData.slice(0, 4));
  let mes = Number(primeiraData.slice(5, 7));
  const mesHoje = hoje.slice(0, 7);
  for (;;) {
    const chave = `${ano}-${String(mes).padStart(2, "0")}`;
    if (chave > mesHoje) break;
    const ultimo = new Date(Date.UTC(ano, mes, 0)).toISOString().slice(0, 10);
    pontos.push({ mes: chave, data: chave === mesHoje ? hoje : ultimo });
    mes++;
    if (mes > 12) {
      mes = 1;
      ano++;
    }
  }
  return pontos.slice(-maximo);
}
