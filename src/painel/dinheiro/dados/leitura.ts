import "server-only";
import { and, asc, desc, eq, inArray, isNotNull, sql } from "drizzle-orm";
import type { Edicao } from "@/painel/ui/dinheiro/lancar/contexto";
import type {
  CompraParcelada,
  DadosMotor,
  FormaPagamento,
  Lancamento,
  Provisao,
  Recorrente,
  SituacaoDespesa,
  SituacaoReceita,
} from "@/painel/dinheiro/motor";
import { db } from "./db";
import * as t from "./schema";

// Leituras sempre filtradas pelo usuário (stack, regra 7). Quem chama já passou por exigirUsuario().

export async function obterConta(usuarioId: string) {
  const [linha] = await db.select().from(t.conta).where(eq(t.conta.usuarioId, usuarioId));
  return linha ?? null;
}

export async function listarCartoes(usuarioId: string) {
  return db.select().from(t.cartao).where(eq(t.cartao.usuarioId, usuarioId)).orderBy(asc(t.cartao.criadoEm));
}

function forma(f: "fixa" | "debito" | "cartao", cartaoId: string | null): FormaPagamento {
  return f === "cartao" ? { tipo: "cartao", cartaoId: cartaoId! } : { tipo: f };
}

const ligacao = (provisaoId: string | null, provisaoMes: string | null) =>
  provisaoId && provisaoMes ? { provisaoId, mes: provisaoMes } : undefined;

/** Tudo o que o motor precisa para calcular a projeção de um usuário. */
export async function carregarDadosMotor(usuarioId: string): Promise<DadosMotor | null> {
  const conta = await obterConta(usuarioId);
  if (!conta) return null;

  const [lancamentos, receitas, recebimentos, recorrentes, compras, provisoes, ajustes] = await Promise.all([
    db
      .select()
      .from(t.lancamento)
      .where(eq(t.lancamento.usuarioId, usuarioId))
      .orderBy(sql`${t.lancamento.ordem} asc nulls last`, asc(t.lancamento.criadoEm)),
    db.select().from(t.receita).where(eq(t.receita.usuarioId, usuarioId)).orderBy(asc(t.receita.criadoEm)),
    db.select().from(t.recebimentoPJ).where(eq(t.recebimentoPJ.usuarioId, usuarioId)).orderBy(asc(t.recebimentoPJ.criadoEm)),
    db.select().from(t.recorrente).where(eq(t.recorrente.usuarioId, usuarioId)),
    db.select().from(t.compraParcelada).where(eq(t.compraParcelada.usuarioId, usuarioId)),
    db.select().from(t.provisao).where(eq(t.provisao.usuarioId, usuarioId)),
    db.select().from(t.ajuste).where(eq(t.ajuste.usuarioId, usuarioId)).orderBy(asc(t.ajuste.criadoEm)),
  ]);

  const idsRecorrentes = recorrentes.map((r) => r.id);
  const idsCompras = compras.map((c) => c.id);
  const idsProvisoes = provisoes.map((p) => p.id);
  const [excecoesRecorrentes, parcelas, excecoesProvisoes] = await Promise.all([
    idsRecorrentes.length
      ? db.select().from(t.recorrenteExcecao).where(inArray(t.recorrenteExcecao.recorrenteId, idsRecorrentes))
      : [],
    idsCompras.length ? db.select().from(t.parcela).where(inArray(t.parcela.compraId, idsCompras)) : [],
    idsProvisoes.length
      ? db.select().from(t.provisaoExcecao).where(inArray(t.provisaoExcecao.provisaoId, idsProvisoes))
      : [],
  ]);

  return {
    saldoInicial: conta.saldoInicial,
    mesInicio: conta.mesInicio,
    lancamentos: lancamentos.map(
      (l): Lancamento => ({
        id: l.id,
        descricao: l.descricao,
        valor: l.valor,
        mes: l.mes,
        forma: forma(l.forma, l.cartaoId),
        situacao: l.situacao,
        estorno: l.estorno,
        categoriaId: l.categoriaId ?? undefined,
        provisao: ligacao(l.provisaoId, l.provisaoMes),
        jaNoSaldoInicial: l.jaNoSaldoInicial,
        ordem: l.ordem ?? undefined,
      }),
    ),
    receitas: receitas.map((r) => ({
      id: r.id,
      tipo: r.tipo,
      descricao: r.descricao ?? undefined,
      valor: r.valor,
      mes: r.mes,
      situacao: r.situacao,
    })),
    recebimentosPJ: recebimentos.map((r) => ({
      id: r.id,
      descricao: r.descricao,
      valor: r.valor,
      mes: r.mes,
      situacao: r.situacao,
    })),
    recorrentes: recorrentes.map((r): Recorrente => {
      const base = {
        id: r.id,
        descricao: r.descricao,
        valor: r.valor,
        mesInicio: r.mesInicio,
        mesFim: r.mesFim ?? undefined,
        categoriaId: r.categoriaId ?? undefined,
        excecoes: excecoesRecorrentes
          .filter((e) => e.recorrenteId === r.id)
          .map((e) => ({
            mes: e.mes,
            valor: e.valor ?? undefined,
            removida: e.removida,
            situacao: (e.situacao ?? undefined) as SituacaoDespesa | SituacaoReceita | undefined,
            jaNoSaldoInicial: e.jaNoSaldoInicial,
          })),
      };
      return r.natureza === "despesa"
        ? { ...base, natureza: "despesa", forma: forma(r.forma!, r.cartaoId) }
        : { ...base, natureza: "receita", tipoReceita: r.tipoReceita! };
    }),
    comprasParceladas: compras.map(
      (c): CompraParcelada => ({
        id: c.id,
        descricao: c.descricao,
        cartaoId: c.cartaoId,
        categoriaId: c.categoriaId ?? undefined,
        parcelas: parcelas
          .filter((p) => p.compraId === c.id)
          .sort((a, b) => a.numero - b.numero)
          .map((p) => ({
            numero: p.numero,
            total: p.total,
            mes: p.mes,
            valor: p.valor,
            situacao: p.situacao,
            provisao: ligacao(p.provisaoId, p.provisaoMes),
            jaNoSaldoInicial: p.jaNoSaldoInicial,
            ordem: p.ordem ?? undefined,
          })),
      }),
    ),
    provisoes: provisoes.map(
      (p): Provisao => ({
        id: p.id,
        nome: p.nome,
        estimado: p.estimado,
        mesInicio: p.mesInicio,
        mesFim: p.mesFim ?? undefined,
        categoriaId: p.categoriaId ?? undefined,
        forma: forma(p.forma, p.cartaoId),
        excecoes: excecoesProvisoes
          .filter((e) => e.provisaoId === p.id)
          .map((e) => ({ mes: e.mes, estimado: e.estimado ?? undefined, removida: e.removida, encerrada: e.encerrada })),
      }),
    ),
    ajustes: ajustes.map((a) => ({ id: a.id, mes: a.mes, valor: a.valor, motivo: a.motivo })),
  };
}

/** Dados de edição dos itens avulsos dos meses pedidos (P02). Recorrentes e parcelas ganham edição com as telas deles. */
export async function carregarEdicoes(usuarioId: string, meses: string[]) {
  const mapa = new Map<string, Edicao>();
  const observacoes = new Map<string, string | null>();
  /** Data da compra (AAAA-MM-DD) por item do motor: lançamento pelo id, parcela por "compra#número". */
  const datas = new Map<string, string>();
  if (!meses.length) return { mapa, observacoes, datas };
  const [lancamentos, receitas, recebimentos, compras] = await Promise.all([
    db.select().from(t.lancamento).where(and(eq(t.lancamento.usuarioId, usuarioId), inArray(t.lancamento.mes, meses))),
    db.select().from(t.receita).where(and(eq(t.receita.usuarioId, usuarioId), inArray(t.receita.mes, meses))),
    db.select().from(t.recebimentoPJ).where(and(eq(t.recebimentoPJ.usuarioId, usuarioId), inArray(t.recebimentoPJ.mes, meses))),
    db
      .select({ id: t.compraParcelada.id, data: t.compraParcelada.data, total: t.parcela.total, numero: t.parcela.numero })
      .from(t.compraParcelada)
      .innerJoin(t.parcela, eq(t.parcela.compraId, t.compraParcelada.id))
      .where(and(eq(t.compraParcelada.usuarioId, usuarioId), inArray(t.parcela.mes, meses), isNotNull(t.compraParcelada.data))),
  ]);
  for (const c of compras) if (c.data) datas.set(`${c.id}#${c.numero}`, c.data);
  for (const l of lancamentos) {
    observacoes.set(l.id, l.observacao);
    if (l.data) datas.set(l.id, l.data);
    mapa.set(l.id, {
      origem: "lancamento",
      id: l.id,
      descricao: l.descricao,
      valor: l.valor,
      forma: l.forma === "cartao" ? l.cartaoId! : l.forma,
      mes: l.mes,
      situacao: l.situacao,
      estorno: l.estorno,
      observacao: l.observacao,
      data: l.data,
      provisaoId: l.provisaoId,
      categoriaId: l.categoriaId,
    });
  }
  for (const r of receitas) {
    mapa.set(r.id, { origem: "receita", id: r.id, tipo: r.tipo, descricao: r.descricao, valor: r.valor, mes: r.mes, situacao: r.situacao });
  }
  for (const r of recebimentos) {
    mapa.set(r.id, { origem: "recebimentoPJ", id: r.id, tipo: "pj", descricao: r.descricao, valor: r.valor, mes: r.mes, situacao: r.situacao });
  }
  return { mapa, observacoes, datas };
}

export async function listarRecorrentes(usuarioId: string) {
  return db.select().from(t.recorrente).where(eq(t.recorrente.usuarioId, usuarioId)).orderBy(asc(t.recorrente.descricao));
}

export async function listarConferencias(usuarioId: string) {
  return db
    .select()
    .from(t.conferencia)
    .where(eq(t.conferencia.usuarioId, usuarioId))
    .orderBy(sql`${t.conferencia.data} desc`, sql`${t.conferencia.criadoEm} desc`)
    .limit(24);
}

export async function ultimaConferenciaDoMes(usuarioId: string, mes: string) {
  const [c] = await db
    .select()
    .from(t.conferencia)
    .where(and(eq(t.conferencia.usuarioId, usuarioId), eq(t.conferencia.mes, mes)))
    .orderBy(sql`${t.conferencia.data} desc`, sql`${t.conferencia.criadoEm} desc`)
    .limit(1);
  return c ?? null;
}

export async function listarCategorias(usuarioId: string) {
  return db.select().from(t.categoria).where(eq(t.categoria.usuarioId, usuarioId)).orderBy(asc(t.categoria.nome));
}

/**
 * Última categoria usada para cada descrição (normalizada), para sugerir no Lançar (M9).
 * Lançamentos mais recentes vencem; contas fixas e compras parceladas completam.
 */
/** Clientes de recebimentos PJ já usados (sem repetir), do mais recente para o mais antigo. */
export async function listarClientesPJ(usuarioId: string): Promise<string[]> {
  const linhas = await db
    .select({ descricao: t.recebimentoPJ.descricao, criadoEm: t.recebimentoPJ.criadoEm })
    .from(t.recebimentoPJ)
    .where(eq(t.recebimentoPJ.usuarioId, usuarioId))
    .orderBy(desc(t.recebimentoPJ.criadoEm))
    .limit(200);
  const vistos = new Map<string, string>();
  for (const l of linhas) {
    const chave = l.descricao.trim().toLocaleLowerCase("pt-BR");
    if (chave && !vistos.has(chave)) vistos.set(chave, l.descricao.trim());
  }
  return [...vistos.values()].slice(0, 30);
}

/** Se a pessoa já lançou algum recebimento PJ: sem nenhum, a tela de Recebimentos PJ sai do menu. */
export async function temRecebimentosPJ(usuarioId: string): Promise<boolean> {
  const [linha] = await db.select({ id: t.recebimentoPJ.id }).from(t.recebimentoPJ).where(eq(t.recebimentoPJ.usuarioId, usuarioId)).limit(1);
  return Boolean(linha);
}

/** Recebimentos PJ de todos os meses (T26), do mês mais recente para o mais antigo. */
export async function listarRecebimentosPJ(usuarioId: string) {
  return db
    .select()
    .from(t.recebimentoPJ)
    .where(eq(t.recebimentoPJ.usuarioId, usuarioId))
    .orderBy(desc(t.recebimentoPJ.mes), asc(t.recebimentoPJ.criadoEm));
}

export async function historicoDeCategorias(usuarioId: string): Promise<Record<string, string>> {
  const { normalizarDescricao } = await import("@/painel/dinheiro/lib/categorias");
  const [lancamentos, recorrentes, compras] = await Promise.all([
    db
      .select({ descricao: t.lancamento.descricao, categoriaId: t.lancamento.categoriaId })
      .from(t.lancamento)
      .where(and(eq(t.lancamento.usuarioId, usuarioId), sql`${t.lancamento.categoriaId} is not null`))
      .orderBy(asc(t.lancamento.criadoEm)),
    db
      .select({ descricao: t.recorrente.descricao, categoriaId: t.recorrente.categoriaId })
      .from(t.recorrente)
      .where(and(eq(t.recorrente.usuarioId, usuarioId), sql`${t.recorrente.categoriaId} is not null`)),
    db
      .select({ descricao: t.compraParcelada.descricao, categoriaId: t.compraParcelada.categoriaId })
      .from(t.compraParcelada)
      .where(and(eq(t.compraParcelada.usuarioId, usuarioId), sql`${t.compraParcelada.categoriaId} is not null`)),
  ]);
  const mapa: Record<string, string> = {};
  for (const linha of [...recorrentes, ...compras, ...lancamentos]) mapa[normalizarDescricao(linha.descricao)] = linha.categoriaId!;
  return mapa;
}

/**
 * Forma de pagamento usada da última vez com cada descrição (lançar por frase, item 3.2): "debito", "fixa" ou o
 * id do cartão. Compras parceladas contam como o cartão delas.
 */
export async function historicoDeFormas(usuarioId: string): Promise<Record<string, string>> {
  const { normalizarDescricao } = await import("@/painel/dinheiro/lib/categorias");
  const [lancamentos, compras] = await Promise.all([
    db
      .select({ descricao: t.lancamento.descricao, forma: t.lancamento.forma, cartaoId: t.lancamento.cartaoId, criadoEm: t.lancamento.criadoEm })
      .from(t.lancamento)
      .where(eq(t.lancamento.usuarioId, usuarioId)),
    db
      .select({ descricao: t.compraParcelada.descricao, cartaoId: t.compraParcelada.cartaoId, criadoEm: t.compraParcelada.criadoEm })
      .from(t.compraParcelada)
      .where(eq(t.compraParcelada.usuarioId, usuarioId)),
  ]);
  const todas = [
    ...lancamentos.map((l) => ({ descricao: l.descricao, forma: l.forma === "cartao" ? l.cartaoId! : l.forma, criadoEm: l.criadoEm })),
    ...compras.map((c) => ({ descricao: c.descricao, forma: c.cartaoId, criadoEm: c.criadoEm })),
  ].sort((a, b) => a.criadoEm.getTime() - b.criadoEm.getTime());
  const mapa: Record<string, string> = {};
  for (const linha of todas) mapa[normalizarDescricao(linha.descricao)] = linha.forma;
  return mapa;
}

/** Descrições ainda sem categoria (lançamentos, contas fixas e compras parceladas), agrupadas. */
export async function listarSemCategoria(usuarioId: string) {
  const { normalizarDescricao } = await import("@/painel/dinheiro/lib/categorias");
  const [lancamentos, recorrentes, compras] = await Promise.all([
    db
      .select({ descricao: t.lancamento.descricao, valor: t.lancamento.valor })
      .from(t.lancamento)
      .where(and(eq(t.lancamento.usuarioId, usuarioId), sql`${t.lancamento.categoriaId} is null`)),
    db
      .select({ descricao: t.recorrente.descricao, valor: t.recorrente.valor, natureza: t.recorrente.natureza })
      .from(t.recorrente)
      .where(and(eq(t.recorrente.usuarioId, usuarioId), sql`${t.recorrente.categoriaId} is null`)),
    db
      .select({ descricao: t.compraParcelada.descricao })
      .from(t.compraParcelada)
      .where(and(eq(t.compraParcelada.usuarioId, usuarioId), sql`${t.compraParcelada.categoriaId} is null`)),
  ]);
  const grupos = new Map<string, { descricao: string; quantidade: number; total: number }>();
  const somar = (descricao: string, valor: number) => {
    const chave = normalizarDescricao(descricao);
    const g = grupos.get(chave) ?? { descricao, quantidade: 0, total: 0 };
    g.quantidade += 1;
    g.total += valor;
    grupos.set(chave, g);
  };
  for (const l of lancamentos) somar(l.descricao, l.valor);
  for (const r of recorrentes.filter((r) => r.natureza === "despesa")) somar(r.descricao, r.valor);
  for (const c of compras) somar(c.descricao, 0);
  return [...grupos.values()].sort((a, b) => b.quantidade - a.quantidade || b.total - a.total);
}
