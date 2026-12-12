"use server";

import { and, eq } from "drizzle-orm";
import { refresh } from "next/cache";
import { z } from "zod";
import { dataDeHoje } from "@/painel/dinheiro/lib/formato";
import { compararMeses } from "@/painel/dinheiro/motor";
import type { Resultado } from "./acoes";
import { garantirCategoriasPadrao } from "./categorias-padrao";
import { db } from "./db";
import { obterConta } from "./leitura";
import * as t from "./schema";
import { exigirUsuario } from "./sessao";

// Investimentos (29/11/2026). An application can leave the account (a lançamento in the "Investimento" category,
// which is not spending) and a redemption can come back to it (a receita of the "resgate" kind). The movement keeps
// the link, so deleting one can take the other with it.

const ok = <T,>(dados: T): Resultado<T> => ({ ok: true, dados });
const falha = (erro: string, campos?: Record<string, string>): Resultado<never> => ({ ok: false, erro, campos });

const dataSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Escolha uma data.");
const centavos = z.number().int("Valor inválido.").refine(Number.isSafeInteger, "Valor alto demais.");

function primeiroErro(erro: z.ZodError) {
  const campos: Record<string, string> = {};
  for (const issue of erro.issues) campos[String(issue.path[0] ?? "geral")] ??= issue.message;
  return falha("Confira os campos destacados.", campos);
}

async function meuInvestimento(usuarioId: string, id: string) {
  const [inv] = await db.select().from(t.investimento).where(and(eq(t.investimento.id, id), eq(t.investimento.usuarioId, usuarioId)));
  return inv ?? null;
}

async function categoriaInvestimento(usuarioId: string) {
  await garantirCategoriasPadrao(usuarioId);
  const [c] = await db
    .select({ id: t.categoria.id })
    .from(t.categoria)
    .where(and(eq(t.categoria.usuarioId, usuarioId), eq(t.categoria.nome, "Investimento")));
  if (c) return c.id;
  const [nova] = await db.insert(t.categoria).values({ usuarioId, nome: "Investimento", cor: null }).returning({ id: t.categoria.id });
  return nova.id;
}

// ---------- Investimentos ----------

const investimentoSchema = z
  .object({
    id: z.string().optional(),
    nome: z.string().trim().min(1, "Dê um nome ao investimento.").max(60, "Use até 60 caracteres."),
    tipo: z.enum(["cdi", "dolar"]),
    /** Centésimos de ponto: 10200 = 102% do CDI. */
    percentualCdi: z.number().int().min(1, "Informe o percentual do CDI.").max(100_000, "Percentual alto demais.").nullable().optional(),
    vencimento: dataSchema.nullable().optional(),
    instituicao: z.string().trim().max(40, "Use até 40 caracteres.").nullable().optional(),
  })
  .refine((d) => d.tipo !== "cdi" || d.percentualCdi, { path: ["percentualCdi"], message: "Informe o percentual do CDI." });

export async function salvarInvestimento(entrada: z.input<typeof investimentoSchema>): Promise<Resultado<{ id: string }>> {
  const usuario = await exigirUsuario();
  const v = investimentoSchema.safeParse(entrada);
  if (!v.success) return primeiroErro(v.error);
  const d = v.data;
  const linha = {
    nome: d.nome,
    percentualCdi: d.tipo === "cdi" ? d.percentualCdi! : null,
    vencimento: d.tipo === "cdi" ? (d.vencimento ?? null) : null,
    instituicao: d.instituicao || null,
  };
  if (d.id) {
    const atual = await meuInvestimento(usuario.id, d.id);
    if (!atual) return falha("Esse investimento não existe mais.");
    if (atual.tipo !== d.tipo) return falha("O tipo de um investimento não muda.");
    await db.update(t.investimento).set(linha).where(eq(t.investimento.id, d.id));
    refresh();
    return ok({ id: d.id });
  }
  const [novo] = await db
    .insert(t.investimento)
    .values({ ...linha, tipo: d.tipo, usuarioId: usuario.id })
    .returning({ id: t.investimento.id });
  refresh();
  return ok(novo);
}

export async function arquivarInvestimento(entrada: { id: string; arquivado: boolean }): Promise<Resultado> {
  const usuario = await exigirUsuario();
  if (!(await meuInvestimento(usuario.id, entrada.id))) return falha("Esse investimento não existe mais.");
  await db.update(t.investimento).set({ arquivado: Boolean(entrada.arquivado) }).where(eq(t.investimento.id, entrada.id));
  refresh();
  return ok(undefined);
}

/** Apaga o investimento e os movimentos dele. O que passou pela conta fica na conta (volta a "já lançados"). */
export async function excluirInvestimento(entrada: { id: string }): Promise<Resultado> {
  const usuario = await exigirUsuario();
  if (!(await meuInvestimento(usuario.id, entrada.id))) return falha("Esse investimento não existe mais.");
  await db.delete(t.investimento).where(and(eq(t.investimento.id, entrada.id), eq(t.investimento.usuarioId, usuario.id)));
  refresh();
  return ok(undefined);
}

// ---------- Movimentos ----------

const movimentoSchema = z.object({
  investimentoId: z.string().min(1),
  tipo: z.enum(["aplicacao", "resgate", "acerto"]),
  data: dataSchema,
  /** Reais: o que saiu, o que voltou ou, no acerto da renda fixa, o saldo bruto do banco. */
  valor: centavos.refine((v) => v >= 0, "O valor não pode ser negativo."),
  /** Só no dólar: centavos de dólar. */
  quantidade: centavos.refine((v) => v >= 0, "A quantidade não pode ser negativa.").nullable().optional(),
  /** Aplicação que saiu da conta, ou resgate que voltou para ela. */
  naConta: z.boolean().default(false),
});

export async function registrarMovimento(entrada: z.input<typeof movimentoSchema>): Promise<Resultado<{ id: string }>> {
  const usuario = await exigirUsuario();
  const v = movimentoSchema.safeParse(entrada);
  if (!v.success) return primeiroErro(v.error);
  const d = v.data;
  const inv = await meuInvestimento(usuario.id, d.investimentoId);
  if (!inv) return falha("Esse investimento não existe mais.");
  const hoje = dataDeHoje();
  const dolar = inv.tipo === "dolar";

  if (d.tipo !== "aplicacao" && d.data > hoje) return falha("Confira os campos destacados.", { data: "Use a data de hoje ou de antes." });
  if (dolar && d.tipo !== "acerto" && !d.quantidade) return falha("Confira os campos destacados.", { quantidade: "Informe quantos dólares." });
  if (d.tipo !== "acerto" && d.valor <= 0) {
    return falha("Confira os campos destacados.", { valor: dolar ? "Informe quantos reais." : "Informe um valor maior que zero." });
  }
  if (dolar && d.tipo === "acerto" && d.quantidade == null) return falha("Confira os campos destacados.", { quantidade: "Informe quantos dólares você tem." });

  const naConta = d.naConta && d.tipo !== "acerto";
  if (naConta) {
    const conta = await obterConta(usuario.id);
    if (!conta) return falha("Configure a conta antes de ligar um movimento a ela.");
    if (compararMeses(d.data.slice(0, 7), conta.mesInicio) < 0) {
      return falha("Confira os campos destacados.", { naConta: "Essa data é anterior ao início do seu uso da conta." });
    }
  }
  const categoriaId = naConta && d.tipo === "aplicacao" ? await categoriaInvestimento(usuario.id) : null;

  const id = await db.transaction(async (tx) => {
    let lancamentoId: string | null = null;
    let receitaId: string | null = null;
    if (naConta && d.tipo === "aplicacao") {
      const [l] = await tx
        .insert(t.lancamento)
        .values({
          usuarioId: usuario.id,
          descricao: `${dolar ? "Compra de dólar" : "Aplicação"} · ${inv.nome}`,
          valor: d.valor,
          mes: d.data.slice(0, 7),
          forma: "debito",
          situacao: d.data <= hoje ? "paga" : "prevista",
          data: d.data,
          categoriaId,
        })
        .returning({ id: t.lancamento.id });
      lancamentoId = l.id;
    } else if (naConta && d.tipo === "resgate") {
      const [r] = await tx
        .insert(t.receita)
        .values({
          usuarioId: usuario.id,
          tipo: "resgate",
          descricao: `${dolar ? "Venda de dólar" : "Resgate"} · ${inv.nome}`,
          valor: d.valor,
          mes: d.data.slice(0, 7),
          situacao: "recebida",
        })
        .returning({ id: t.receita.id });
      receitaId = r.id;
    }
    const [m] = await tx
      .insert(t.movimentoInvestimento)
      .values({
        usuarioId: usuario.id,
        investimentoId: inv.id,
        tipo: d.tipo,
        data: d.data,
        valor: d.valor,
        quantidade: dolar ? (d.quantidade ?? 0) : null,
        lancamentoId,
        receitaId,
      })
      .returning({ id: t.movimentoInvestimento.id });
    return m.id;
  });
  refresh();
  return ok({ id });
}

/** Apaga um movimento. Com `daConta`, apaga também o lançamento ou a receita ligada. */
export async function excluirMovimento(entrada: { id: string; daConta: boolean }): Promise<Resultado> {
  const usuario = await exigirUsuario();
  const [m] = await db
    .select()
    .from(t.movimentoInvestimento)
    .where(and(eq(t.movimentoInvestimento.id, entrada.id), eq(t.movimentoInvestimento.usuarioId, usuario.id)));
  if (!m) return falha("Esse movimento não existe mais.");
  await db.transaction(async (tx) => {
    await tx.delete(t.movimentoInvestimento).where(eq(t.movimentoInvestimento.id, m.id));
    if (!entrada.daConta) return;
    if (m.lancamentoId) await tx.delete(t.lancamento).where(and(eq(t.lancamento.id, m.lancamentoId), eq(t.lancamento.usuarioId, usuario.id)));
    if (m.receitaId) await tx.delete(t.receita).where(and(eq(t.receita.id, m.receitaId), eq(t.receita.usuarioId, usuario.id)));
  });
  refresh();
  return ok(undefined);
}

const ligarSchema = z.object({
  origem: z.enum(["lancamento", "receita"]),
  id: z.string().min(1),
  investimentoId: z.string().min(1),
  data: dataSchema,
  quantidade: centavos.refine((v) => v > 0, "Informe quantos dólares.").nullable().optional(),
});

/** Leva para um investimento uma aplicação (ou um resgate) que já estava lançada na conta, sem lançar de novo. */
export async function ligarAoInvestimento(entrada: z.input<typeof ligarSchema>): Promise<Resultado> {
  const usuario = await exigirUsuario();
  const v = ligarSchema.safeParse(entrada);
  if (!v.success) return primeiroErro(v.error);
  const d = v.data;
  const inv = await meuInvestimento(usuario.id, d.investimentoId);
  if (!inv) return falha("Esse investimento não existe mais.");
  if (inv.tipo === "dolar" && !d.quantidade) return falha("Confira os campos destacados.", { quantidade: "Informe quantos dólares." });

  const tabela = d.origem === "lancamento" ? t.lancamento : t.receita;
  const [linha] = await db
    .select({ id: tabela.id, valor: tabela.valor })
    .from(tabela)
    .where(and(eq(tabela.id, d.id), eq(tabela.usuarioId, usuario.id)));
  if (!linha) return falha("Esse lançamento não existe mais.");
  if (linha.valor <= 0) return falha("Esse lançamento não tem valor para levar.");

  const [ja] = await db
    .select({ id: t.movimentoInvestimento.id })
    .from(t.movimentoInvestimento)
    .where(d.origem === "lancamento" ? eq(t.movimentoInvestimento.lancamentoId, d.id) : eq(t.movimentoInvestimento.receitaId, d.id));
  if (ja) return falha("Esse lançamento já está num investimento.");

  await db.insert(t.movimentoInvestimento).values({
    usuarioId: usuario.id,
    investimentoId: inv.id,
    tipo: d.origem === "lancamento" ? "aplicacao" : "resgate",
    data: d.data,
    valor: linha.valor,
    quantidade: inv.tipo === "dolar" ? d.quantidade! : null,
    lancamentoId: d.origem === "lancamento" ? d.id : null,
    receitaId: d.origem === "receita" ? d.id : null,
  });
  refresh();
  return ok(undefined);
}
