import "server-only";
import { and, asc, desc, eq, inArray, isNull } from "drizzle-orm";
import {
  avaliarCdi,
  avaliarDolar,
  diasEntre,
  fechamentosDosMeses,
  fluxoNoPeriodo,
  somarDias,
  type MovimentoCarteira,
  type PontoDaSerie,
} from "@/painel/dinheiro/motor/investimentos";
import { db } from "./db";
import { garantirSerie, lerSerie } from "./indices";
import * as t from "./schema";

// Investimentos (29/11/2026): the portfolio as the screens see it. Reads the investments and their movements, makes
// sure the Banco Central's series cover them, and asks the engine for each value: today, at the end of last month
// (for "rendeu no mês") and at the end of each month (for the chart).

export type MovimentoDaTela = {
  id: string;
  tipo: "aplicacao" | "resgate" | "acerto";
  data: string;
  valor: number;
  quantidade: number | null;
  /** Saiu da conta ou voltou para ela (há um lançamento ou uma receita ligada). */
  naConta: boolean;
};

export type ItemDaCarteira = {
  id: string;
  nome: string;
  tipo: "cdi" | "dolar";
  instituicao: string | null;
  percentualCdi: number | null;
  vencimento: string | null;
  arquivado: boolean;
  aplicado: number;
  bruto: number;
  rendimento: number;
  /** Rendeu neste mês: a variação desde o fim do mês passado, sem contar o que entrou ou saiu. */
  noMes: number;
  /** Só na renda fixa. */
  liquido: number | null;
  ir: number | null;
  iof: number | null;
  aliquotaIR: number | null;
  /** Só no dólar (centavos de dólar). */
  quantidade: number | null;
  precoMedio: number | null;
  movimentos: MovimentoDaTela[];
};

export type LancamentoSolto = { origem: "lancamento" | "receita"; id: string; descricao: string; valor: number; data: string };

export type Carteira = {
  hoje: string;
  itens: ItemDaCarteira[];
  total: { aplicado: number; bruto: number; rendimento: number; liquido: number; noMes: number };
  /** O fim de cada mês, dos últimos 12. */
  historico: { mes: string; bruto: number; aplicado: number }[];
  /** Dia a dia, desde a primeira aplicação (até 2 anos; mais de 400 dias, de semana em semana), para o gráfico. */
  diario: { data: string; bruto: number; aplicado: number }[];
  cdiAte: string | null;
  /** A última taxa do CDI publicada, em % ao dia, para a simulação. */
  cdiDiario: number | null;
  dolar: { cotacao: number; data: string } | null;
  /** Aplicações e resgates já lançados na conta, ainda sem investimento ligado. */
  soltos: LancamentoSolto[];
};

type Investimento = typeof t.investimento.$inferSelect;

function avaliar(inv: Investimento, movs: MovimentoCarteira[], cdi: PontoDaSerie[], dolar: PontoDaSerie[], ate: string) {
  return inv.tipo === "cdi" ? avaliarCdi(movs, cdi, inv.percentualCdi ?? 10_000, ate) : avaliarDolar(movs, dolar, ate);
}

export async function carregarCarteira(usuarioId: string, hoje: string): Promise<Carteira> {
  const [investimentos, movimentos, soltos] = await Promise.all([
    db.select().from(t.investimento).where(eq(t.investimento.usuarioId, usuarioId)).orderBy(asc(t.investimento.criadoEm)),
    db
      .select()
      .from(t.movimentoInvestimento)
      .where(eq(t.movimentoInvestimento.usuarioId, usuarioId))
      .orderBy(asc(t.movimentoInvestimento.data), asc(t.movimentoInvestimento.criadoEm)),
    lancamentosSoltos(usuarioId),
  ]);

  const primeira = (tipo: "cdi" | "dolar") =>
    movimentos.filter((m) => investimentos.find((i) => i.id === m.investimentoId)?.tipo === tipo).map((m) => m.data)[0] ?? null;
  const desdeCdi = primeira("cdi");
  const desdeDolar = primeira("dolar");
  // Mesmo sem renda fixa (só dólares), a última taxa do CDI, para a simulação.
  const cdiDesde = desdeCdi ?? somarDias(hoje, -15);
  const temAlgum = investimentos.length > 0;
  await Promise.all([temAlgum ? garantirSerie("cdi", cdiDesde, hoje) : null, desdeDolar ? garantirSerie("dolar", desdeDolar, hoje) : null]);
  const [cdi, dolar] = await Promise.all([
    temAlgum ? lerSerie("cdi", cdiDesde) : Promise.resolve([]),
    // The latest rate always (for the screen's note), and the history from the first purchase.
    lerSerie("dolar", somarDias(desdeDolar ?? hoje, -10)),
  ]);

  const fimDoMesPassado = somarDias(`${hoje.slice(0, 7)}-01`, -1);
  const itens: ItemDaCarteira[] = investimentos.map((inv) => {
    const doInv = movimentos.filter((m) => m.investimentoId === inv.id);
    const movs: MovimentoCarteira[] = doInv.map((m) => ({ tipo: m.tipo, data: m.data, valor: m.valor, quantidade: m.quantidade }));
    const agora = avaliar(inv, movs, cdi, dolar, hoje);
    const antes = avaliar(inv, movs, cdi, dolar, fimDoMesPassado);
    const cdiInfo = "liquido" in agora ? agora : null;
    const dolarInfo = "quantidade" in agora ? agora : null;
    return {
      id: inv.id,
      nome: inv.nome,
      tipo: inv.tipo,
      instituicao: inv.instituicao,
      percentualCdi: inv.percentualCdi,
      vencimento: inv.vencimento,
      arquivado: inv.arquivado,
      aplicado: agora.aplicado,
      bruto: agora.bruto,
      rendimento: agora.rendimento,
      noMes: agora.bruto - antes.bruto - fluxoNoPeriodo(movs, fimDoMesPassado, hoje),
      liquido: cdiInfo?.liquido ?? null,
      ir: cdiInfo?.ir ?? null,
      iof: cdiInfo?.iof ?? null,
      aliquotaIR: cdiInfo?.aliquotaIR ?? null,
      quantidade: dolarInfo?.quantidade ?? null,
      precoMedio: dolarInfo?.precoMedio ?? null,
      movimentos: doInv
        .map((m) => ({ id: m.id, tipo: m.tipo, data: m.data, valor: m.valor, quantidade: m.quantidade, naConta: Boolean(m.lancamentoId || m.receitaId) }))
        .reverse(),
    };
  });

  const somar = (campo: "aplicado" | "bruto" | "rendimento" | "noMes") => itens.reduce((s, i) => s + i[campo], 0);
  const primeiraData = movimentos[0]?.data;
  const historico = primeiraData
    ? fechamentosDosMeses(primeiraData, hoje).map(({ mes, data }) => {
        let bruto = 0;
        let aplicado = 0;
        for (const inv of investimentos) {
          const movs = movimentos.filter((m) => m.investimentoId === inv.id).map((m) => ({ tipo: m.tipo, data: m.data, valor: m.valor, quantidade: m.quantidade }));
          const r = avaliar(inv, movs, cdi, dolar, data);
          bruto += r.bruto;
          aplicado += r.aplicado;
        }
        return { mes, bruto, aplicado };
      })
    : [];

  // Dia a dia (03/12/2026): o gráfico mês a mês, com poucos meses, virava uma rampa reta e um degrau.
  const movsPorInv = new Map(
    investimentos.map((inv) => [inv.id, movimentos.filter((m) => m.investimentoId === inv.id).map((m) => ({ tipo: m.tipo, data: m.data, valor: m.valor, quantidade: m.quantidade }))]),
  );
  const diario: Carteira["diario"] = [];
  if (primeiraData) {
    const limite = somarDias(hoje, -730);
    const inicio = primeiraData > limite ? primeiraData : limite;
    const passo = diasEntre(inicio, hoje) > 400 ? 7 : 1;
    const dias: string[] = [];
    for (let d = inicio; d < hoje; d = somarDias(d, passo)) dias.push(d);
    dias.push(hoje);
    for (const data of dias) {
      let bruto = 0;
      let aplicado = 0;
      for (const inv of investimentos) {
        const r = avaliar(inv, movsPorInv.get(inv.id) ?? [], cdi, dolar, data);
        bruto += r.bruto;
        aplicado += r.aplicado;
      }
      diario.push({ data, bruto, aplicado });
    }
  }

  const ultimoDolar = dolar.at(-1);
  return {
    hoje,
    itens,
    total: {
      aplicado: somar("aplicado"),
      bruto: somar("bruto"),
      rendimento: somar("rendimento"),
      liquido: itens.reduce((s, i) => s + (i.liquido ?? i.bruto), 0),
      noMes: somar("noMes"),
    },
    historico,
    diario,
    cdiAte: cdi.at(-1)?.data ?? null,
    cdiDiario: cdi.at(-1)?.valor ?? null,
    dolar: ultimoDolar ? { cotacao: ultimoDolar.valor, data: ultimoDolar.data } : null,
    soltos,
  };
}

/**
 * Applications already in the account (spending in the "Investimento" category) and redemptions (income of the
 * "resgate" kind) with no investment linked: the Gustavo logged some in Planej before this page existed.
 */
async function lancamentosSoltos(usuarioId: string): Promise<LancamentoSolto[]> {
  const categorias = await db
    .select({ id: t.categoria.id })
    .from(t.categoria)
    .where(and(eq(t.categoria.usuarioId, usuarioId), eq(t.categoria.nome, "Investimento")));
  const [lancamentos, receitas] = await Promise.all([
    categorias.length
      ? db
          .select({ id: t.lancamento.id, descricao: t.lancamento.descricao, valor: t.lancamento.valor, data: t.lancamento.data, mes: t.lancamento.mes })
          .from(t.lancamento)
          .leftJoin(t.movimentoInvestimento, eq(t.movimentoInvestimento.lancamentoId, t.lancamento.id))
          .where(
            and(
              eq(t.lancamento.usuarioId, usuarioId),
              inArray(
                t.lancamento.categoriaId,
                categorias.map((c) => c.id),
              ),
              isNull(t.movimentoInvestimento.id),
            ),
          )
          .orderBy(desc(t.lancamento.mes))
          .limit(40)
      : Promise.resolve([]),
    db
      .select({ id: t.receita.id, descricao: t.receita.descricao, valor: t.receita.valor, mes: t.receita.mes })
      .from(t.receita)
      .leftJoin(t.movimentoInvestimento, eq(t.movimentoInvestimento.receitaId, t.receita.id))
      .where(and(eq(t.receita.usuarioId, usuarioId), eq(t.receita.tipo, "resgate"), isNull(t.movimentoInvestimento.id)))
      .orderBy(desc(t.receita.mes))
      .limit(20),
  ]);
  return [
    ...lancamentos.map((l) => ({ origem: "lancamento" as const, id: l.id, descricao: l.descricao, valor: l.valor, data: l.data ?? `${l.mes}-01` })),
    ...receitas.map((r) => ({ origem: "receita" as const, id: r.id, descricao: r.descricao || "Resgate de investimento", valor: r.valor, data: `${r.mes}-01` })),
  ].sort((a, b) => (a.data < b.data ? 1 : -1));
}
