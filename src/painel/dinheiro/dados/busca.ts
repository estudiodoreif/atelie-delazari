import "server-only";
import { and, desc, eq, inArray, or, sql, type SQL } from "drizzle-orm";
import type { AnyPgColumn } from "drizzle-orm/pg-core";
import type { Edicao } from "@/painel/ui/dinheiro/lancar/contexto";
import { lerValor, semAcento } from "@/painel/dinheiro/lib/frase";
import { db } from "./db";
import * as t from "./schema";

// Últimas despesas do Início e busca de lançamentos (S3). Sempre filtradas pelo usuário (stack, regra 7).

export type Encontrado = {
  chave: string;
  tipo: "despesa" | "parcelada" | "receita" | "pj" | "repete";
  descricao: string;
  /** Na compra parcelada, o valor total (ou o da parcela, se faltam as do começo); no que se repete, o valor por mês. */
  valor: number;
  parcelas?: number;
  /** Compra parcelada que começou antes da conta: só existem as parcelas de `primeira` a `parcelas`. */
  primeiraParcela?: number;
  /** Data da compra (AAAA-MM-DD), quando existe. */
  data: string | null;
  /** Mês em que aparece; na parcelada, o da primeira parcela; no que se repete, o primeiro mês. */
  mes: string;
  /** Último mês do que se repete (sem fim: null). */
  mesFim?: string | null;
  cartaoId: string | null;
  categoriaId?: string | null;
  /** "fixa", "debito" ou "cartao"; receitas não têm. */
  forma: "fixa" | "debito" | "cartao" | null;
  estorno: boolean;
  /** Quando foi lançado (ISO), para desempatar a ordem. */
  criadoEm?: string;
  /** Abre o painel Lançar já na edição. O que se repete se edita mês a mês, pela tela de contas fixas ou pelo mês. */
  edicao?: Edicao;
};

/** "Mercado Pão" → "mercado pao": a comparação ignora acento e maiúsculas, no banco. */
const ACENTOS = "áàâãäéèêëíìîïóòôõöúùûüçñ";
const SEM_ACENTOS = "aaaaaeeeeiiiiooooouuuucn";
const normal = (coluna: AnyPgColumn | SQL) => sql`translate(lower(${coluna}), ${ACENTOS}, ${SEM_ACENTOS})`;

const LIMITE_BUSCA = 60;

/**
 * As despesas mais recentes, de qualquer forma de pagamento: compras avulsas e parceladas (a parcelada aparece uma vez).
 * Ordem pela data da compra (sem data, pelo dia em que foi lançada), sem as de data futura.
 */
export async function despesasRecentes(usuarioId: string, hoje: string, limite = 6): Promise<Encontrado[]> {
  const dia = (data: AnyPgColumn, criado: AnyPgColumn) => sql<string>`coalesce(${data}, (${criado} at time zone 'America/Sao_Paulo')::date)`;
  const [avulsas, parceladas] = await Promise.all([
    db
      .select()
      .from(t.lancamento)
      .where(and(eq(t.lancamento.usuarioId, usuarioId), sql`${dia(t.lancamento.data, t.lancamento.criadoEm)} <= ${hoje}`))
      .orderBy(desc(dia(t.lancamento.data, t.lancamento.criadoEm)), desc(t.lancamento.criadoEm))
      .limit(limite),
    consultarParceladas(usuarioId, sql`${dia(t.compraParcelada.data, t.compraParcelada.criadoEm)} <= ${hoje}`, limite),
  ]);
  const chaveDeOrdem = (e: Encontrado) => `${e.data ?? diaEmSaoPaulo(new Date(e.criadoEm ?? 0))}|${e.criadoEm ?? ""}`;
  return [...avulsas.map(daAvulsa), ...parceladas].sort((a, b) => chaveDeOrdem(b).localeCompare(chaveDeOrdem(a))).slice(0, limite);
}

export type ResultadoBusca = {
  itens: Encontrado[];
  /** As categorias cujo nome combina com a busca: os gastos delas entram mesmo sem a palavra na descrição. */
  categorias: string[];
};

/**
 * Busca (S3): acha pela descrição (sem acento, qualquer pedaço), pelo valor ou pela categoria (o nome dela), em
 * compras, parceladas, receitas, recebimentos PJ e no que se repete. Do mês mais recente para o mais antigo.
 */
export async function buscarLancamentos(usuarioId: string, consulta: string): Promise<ResultadoBusca> {
  const termo = semAcento(consulta.trim());
  if (termo.length < 2) return { itens: [], categorias: [] };
  const padrao = `%${termo.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;
  const valor = lerValor(consulta.trim());
  // "mercado" acha também o que está na categoria Mercado, mesmo com outra descrição ("Carrefour").
  const categorias = await db
    .select({ id: t.categoria.id, nome: t.categoria.nome })
    .from(t.categoria)
    .where(and(eq(t.categoria.usuarioId, usuarioId), sql`${normal(t.categoria.nome)} like ${padrao}`));
  const ids = categorias.map((c) => c.id);
  const casa = (descricao: AnyPgColumn, coluna: AnyPgColumn, categoria?: AnyPgColumn) =>
    or(
      sql`${normal(descricao)} like ${padrao}`,
      valor === undefined ? undefined : sql`abs(${coluna}) = ${valor}`,
      categoria && ids.length ? inArray(categoria, ids) : undefined,
    )!;

  const [avulsas, parceladas, receitas, recebimentos, recorrentes] = await Promise.all([
    db
      .select()
      .from(t.lancamento)
      .where(and(eq(t.lancamento.usuarioId, usuarioId), casa(t.lancamento.descricao, t.lancamento.valor, t.lancamento.categoriaId)))
      .orderBy(desc(t.lancamento.mes), desc(t.lancamento.data), desc(t.lancamento.criadoEm))
      .limit(LIMITE_BUSCA),
    consultarParceladas(usuarioId, casa(t.compraParcelada.descricao, t.parcela.valor, t.compraParcelada.categoriaId), LIMITE_BUSCA),
    db
      .select()
      .from(t.receita)
      .where(and(eq(t.receita.usuarioId, usuarioId), casa(t.receita.descricao, t.receita.valor)))
      .orderBy(desc(t.receita.mes))
      .limit(LIMITE_BUSCA),
    db
      .select()
      .from(t.recebimentoPJ)
      .where(and(eq(t.recebimentoPJ.usuarioId, usuarioId), casa(t.recebimentoPJ.descricao, t.recebimentoPJ.valor)))
      .orderBy(desc(t.recebimentoPJ.mes))
      .limit(LIMITE_BUSCA),
    db
      .select()
      .from(t.recorrente)
      .where(and(eq(t.recorrente.usuarioId, usuarioId), casa(t.recorrente.descricao, t.recorrente.valor, t.recorrente.categoriaId)))
      .orderBy(desc(t.recorrente.mesInicio))
      .limit(LIMITE_BUSCA),
  ]);

  const encontrados: Encontrado[] = [
    ...avulsas.map(daAvulsa),
    ...parceladas,
    ...receitas.map(
      (r): Encontrado => ({
        chave: `receita:${r.id}`,
        tipo: "receita",
        descricao: r.descricao ?? "",
        valor: r.valor,
        data: null,
        mes: r.mes,
        cartaoId: null,
        forma: null,
        estorno: false,
        edicao: { origem: "receita", id: r.id, tipo: r.tipo, descricao: r.descricao, valor: r.valor, mes: r.mes, situacao: r.situacao },
      }),
    ),
    ...recebimentos.map(
      (r): Encontrado => ({
        chave: `pj:${r.id}`,
        tipo: "pj",
        descricao: r.descricao,
        valor: r.valor,
        data: null,
        mes: r.mes,
        cartaoId: null,
        forma: null,
        estorno: false,
        edicao: { origem: "recebimentoPJ", id: r.id, tipo: "pj", descricao: r.descricao, valor: r.valor, mes: r.mes, situacao: r.situacao },
      }),
    ),
    ...recorrentes.map(
      (r): Encontrado => ({
        chave: `repete:${r.id}`,
        tipo: "repete",
        descricao: r.descricao,
        valor: r.valor,
        data: null,
        mes: r.mesInicio,
        mesFim: r.mesFim,
        cartaoId: r.cartaoId,
        categoriaId: r.categoriaId,
        forma: r.natureza === "receita" ? null : r.forma,
        estorno: false,
      }),
    ),
  ];
  return {
    itens: encontrados.sort((a, b) => b.mes.localeCompare(a.mes) || (b.data ?? "").localeCompare(a.data ?? "")).slice(0, LIMITE_BUSCA),
    categorias: categorias.map((c) => c.nome),
  };
}

function daAvulsa(l: typeof t.lancamento.$inferSelect): Encontrado {
  return {
    chave: `lancamento:${l.id}`,
    tipo: "despesa",
    descricao: l.descricao,
    valor: l.valor,
    data: l.data,
    mes: l.mes,
    cartaoId: l.cartaoId,
    categoriaId: l.categoriaId,
    forma: l.forma,
    estorno: l.estorno,
    criadoEm: l.criadoEm.toISOString(),
    edicao: {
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
    },
  };
}

/** Compras parceladas pela primeira parcela que existe: uma linha por compra, com o total somado e a edição do parcelamento. */
async function consultarParceladas(usuarioId: string, filtro: SQL, limite: number): Promise<Encontrado[]> {
  const linhas = await db
    .select({
      id: t.compraParcelada.id,
      descricao: t.compraParcelada.descricao,
      cartaoId: t.compraParcelada.cartaoId,
      categoriaId: t.compraParcelada.categoriaId,
      data: t.compraParcelada.data,
      criadoEm: t.compraParcelada.criadoEm,
      mes: t.parcela.mes,
      valor: t.parcela.valor,
      numero: t.parcela.numero,
      total: t.parcela.total,
      situacao: t.parcela.situacao,
      soma: sql<string>`(select sum(p.valor) from ${t.parcela} p where p.compra_id = ${t.compraParcelada.id})`,
    })
    .from(t.compraParcelada)
    // A primeira parcela que existe: quem começou a usar o app no meio de um parcelamento só tem as de depois.
    .innerJoin(
      t.parcela,
      and(
        eq(t.parcela.compraId, t.compraParcelada.id),
        sql`${t.parcela.numero} = (select min(p2.numero) from ${t.parcela} p2 where p2.compra_id = ${t.compraParcelada.id})`,
      ),
    )
    .where(and(eq(t.compraParcelada.usuarioId, usuarioId), filtro))
    .orderBy(desc(t.parcela.mes), desc(t.compraParcelada.criadoEm))
    .limit(limite);
  return linhas.map((c) => ({
    chave: `parcelada:${c.id}`,
    tipo: "parcelada",
    descricao: c.descricao,
    // Sem as primeiras parcelas, a soma não é o total da compra: a linha mostra a parcela e de qual a qual existem.
    valor: c.numero === 1 ? Number(c.soma) : c.valor,
    parcelas: c.total,
    primeiraParcela: c.numero === 1 ? undefined : c.numero,
    data: c.data,
    mes: c.mes,
    cartaoId: c.cartaoId,
    categoriaId: c.categoriaId,
    forma: "cartao",
    estorno: false,
    criadoEm: c.criadoEm.toISOString(),
    edicao: {
      origem: "parcela",
      compraId: c.id,
      numero: c.numero,
      total: c.total,
      mes: c.mes,
      descricao: c.descricao,
      valor: c.valor,
      realizado: c.situacao === "paga",
    },
  }));
}

/** O dia (AAAA-MM-DD) de um instante, em São Paulo. */
function diaEmSaoPaulo(instante: Date): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(instante);
}
