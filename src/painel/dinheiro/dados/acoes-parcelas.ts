"use server";

import { and, asc, eq, ne } from "drizzle-orm";
import { refresh } from "next/cache";
import { z } from "zod";
import { mesDeHoje } from "@/painel/dinheiro/lib/formato";
import { calcularProjecao, compararMeses, editarParcelamento, escolherProvisaoParaAbater, gerarParcelas, previaDaEdicao, type CompraParcelada } from "@/painel/dinheiro/motor";
import type { Resultado } from "./acoes";
import { db } from "./db";
import { registrarEvento } from "./eventos";
import { mesesComFaturaPaga } from "./faturas";
import { carregarDadosMotor, obterConta } from "./leitura";
import * as t from "./schema";
import { exigirUsuario } from "./sessao";

// Compra parcelada (M6): lançada uma vez, gera as N parcelas em faturas seguidas (RM23 a RM27).

const ok = <T,>(dados: T): Resultado<T> => ({ ok: true, dados });
const falha = (erro: string, campos?: Record<string, string>): Resultado<never> => ({ ok: false, erro, campos });

const compraSchema = z.object({
  descricao: z.string().trim().min(1, "Preencha a descrição.").max(120),
  valor: z.number().int("Valor inválido.").positive("Digite o valor."),
  /** O valor digitado é o total da compra ou o de cada parcela (RM24, RM25). */
  tipoValor: z.enum(["total", "parcela"]),
  parcelas: z.number().int().min(2, "Use pelo menos 2 parcelas.").max(72, "Use até 72 parcelas."),
  cartaoId: z.string().min(1, "Escolha o cartão."),
  mesPrimeiraFatura: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/, "Escolha o mês da primeira fatura."),
  categoriaId: z.string().nullable().optional(),
  /** Cada parcela abate da provisão do mesmo cartão no mês da sua fatura (RM46). */
  abaterProvisoes: z.boolean().optional(),
  /** Data da compra (AAAA-MM-DD), opcional (item 2.1). */
  data: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  /** De onde veio a compra, só para o registro de uso (item 1.2). */
  origem: z.enum(["simulacao", "frase"]).optional(),
});

export async function salvarCompraParcelada(entrada: z.input<typeof compraSchema>): Promise<Resultado<{ id: string; abatidas: number }>> {
  const usuario = await exigirUsuario();
  const v = compraSchema.safeParse(entrada);
  if (!v.success) {
    const campos: Record<string, string> = {};
    for (const i of v.error.issues) campos[String(i.path[0] ?? "geral")] ??= i.message;
    return falha("Confira os campos destacados.", campos);
  }
  const d = v.data;
  const conta = await obterConta(usuario.id);
  if (!conta) return falha("Configure sua conta primeiro.");
  if (compararMeses(d.mesPrimeiraFatura, conta.mesInicio) < 0) {
    return falha("Confira os campos destacados.", { mes: "Esse mês é anterior ao início do seu uso." });
  }
  const [cartao] = await db
    .select({ id: t.cartao.id })
    .from(t.cartao)
    .where(and(eq(t.cartao.id, d.cartaoId), eq(t.cartao.usuarioId, usuario.id)));
  if (!cartao) return falha("Confira os campos destacados.", { forma: "Cartão não encontrado." });

  if (d.categoriaId) {
    const [c] = await db.select({ id: t.categoria.id }).from(t.categoria).where(and(eq(t.categoria.id, d.categoriaId), eq(t.categoria.usuarioId, usuario.id)));
    if (!c) return falha("Confira os campos destacados.", { categoria: "Categoria não encontrada." });
  }
  const parcelas = gerarParcelas(d.tipoValor === "total" ? { valorTotal: d.valor } : { valorParcela: d.valor }, d.parcelas, d.mesPrimeiraFatura);
  // Parcela que cai numa fatura já paga entra paga (a situação no cartão é da fatura).
  const pagas = await mesesComFaturaPaga(usuario.id, d.cartaoId, parcelas.map((p) => p.mes));
  const provisaoDe = d.abaterProvisoes ? await provisoesDasParcelas(usuario.id, d.cartaoId, parcelas.map((p) => p.mes), d) : new Map<string, string>();
  const id = crypto.randomUUID();
  await db.transaction(async (tx) => {
    await tx.insert(t.compraParcelada).values({ id, usuarioId: usuario.id, descricao: d.descricao, cartaoId: d.cartaoId, categoriaId: d.categoriaId ?? null, data: d.data ?? null });
    await tx.insert(t.parcela).values(
      parcelas.map((p) => {
        const provisaoId = provisaoDe.get(p.mes) ?? null;
        return { compraId: id, numero: p.numero, total: p.total, mes: p.mes, valor: p.valor, situacao: pagas.has(p.mes) ? ("paga" as const) : p.situacao, provisaoId, provisaoMes: provisaoId ? p.mes : null };
      }),
    );
  });
    registrarEvento(usuario.id, "lancamento_criado", "parcelada");
  if (d.origem === "simulacao") registrarEvento(usuario.id, "simulacao_efetivada");

  refresh();
  return ok({ id, abatidas: provisaoDe.size });
}

/** Para cada mês das parcelas, a provisão do cartão escolhida pela RM46 (mês → id da provisão). */
async function provisoesDasParcelas(usuarioId: string, cartaoId: string, meses: string[], gasto: { descricao: string; categoriaId?: string | null }) {
  const escolhidas = new Map<string, string>();
  const dados = await carregarDadosMotor(usuarioId);
  if (!dados || !meses.length) return escolhidas;
  const projecao = calcularProjecao(dados, { mesAtual: mesDeHoje(), quantidadeMeses: compararMeses(meses.at(-1)!, dados.mesInicio) + 1 });
  for (const m of projecao.meses) {
    if (!meses.includes(m.mes)) continue;
    const doCartao = m.provisoes
      .filter((p) => p.forma?.tipo === "cartao" && p.forma.cartaoId === cartaoId)
      .map((p) => ({ id: p.provisaoId, nome: p.nome, categoriaId: p.categoriaId, encerrada: p.encerrada }));
    const escolhida = escolherProvisaoParaAbater(doCartao, gasto);
    if (escolhida) escolhidas.set(m.mes, escolhida.id);
  }
  return escolhidas;
}

async function compraDoUsuario(usuarioId: string, compraId: string) {
  const [c] = await db
    .select({ id: t.compraParcelada.id, descricao: t.compraParcelada.descricao })
    .from(t.compraParcelada)
    .where(and(eq(t.compraParcelada.id, compraId), eq(t.compraParcelada.usuarioId, usuarioId)));
  return c ?? null;
}

/** Marca uma parcela como paga ou volta para prevista. */
export async function alternarParcela(entrada: { compraId: string; numero: number }): Promise<Resultado> {
  const usuario = await exigirUsuario();
  // Dados vindos do navegador: tipo, tamanho e formato antes de qualquer consulta.
  if (!z.object({ compraId: z.string().min(1).max(64), numero: z.number().int().min(1).max(120) }).safeParse(entrada).success) return falha("Pedido inválido.");
  if (!(await compraDoUsuario(usuario.id, entrada.compraId))) return falha("Essa compra não existe mais.");
  const [p] = await db
    .select({ situacao: t.parcela.situacao })
    .from(t.parcela)
    .where(and(eq(t.parcela.compraId, entrada.compraId), eq(t.parcela.numero, entrada.numero)));
  if (!p) return falha("Essa parcela não existe mais.");
  await db
    .update(t.parcela)
    .set({ situacao: p.situacao === "paga" ? "prevista" : "paga" })
    .where(and(eq(t.parcela.compraId, entrada.compraId), eq(t.parcela.numero, entrada.numero)));
    if (p.situacao !== "paga") registrarEvento(usuario.id, "marcado_pago", "parcela");

  refresh();
  return ok(undefined);
}

/** Cancela as parcelas que ainda não foram pagas (RM27). Sem nenhuma paga, a compra some inteira. */
export async function cancelarParcelamento(entrada: { compraId: string }): Promise<Resultado<{ canceladas: number }>> {
  const usuario = await exigirUsuario();
  // Dados vindos do navegador: tipo, tamanho e formato antes de qualquer consulta.
  if (!z.object({ compraId: z.string().min(1).max(64) }).safeParse(entrada).success) return falha("Pedido inválido.");
  if (!(await compraDoUsuario(usuario.id, entrada.compraId))) return falha("Essa compra não existe mais.");
  const canceladas = await db.transaction(async (tx) => {
    const apagadas = await tx
      .delete(t.parcela)
      .where(and(eq(t.parcela.compraId, entrada.compraId), ne(t.parcela.situacao, "paga")))
      .returning({ numero: t.parcela.numero });
    const restantes = await tx.select({ numero: t.parcela.numero }).from(t.parcela).where(eq(t.parcela.compraId, entrada.compraId));
    if (!restantes.length) await tx.delete(t.compraParcelada).where(eq(t.compraParcelada.id, entrada.compraId));
    return apagadas.length;
  });
  refresh();
  return ok({ canceladas });
}

/** A compra inteira, como o motor espera, para a prévia do P04 (RM51). Só do usuário logado. */
async function compraParaMotor(usuarioId: string, compraId: string): Promise<CompraParcelada | null> {
  const [c] = await db
    .select({ id: t.compraParcelada.id, descricao: t.compraParcelada.descricao, cartaoId: t.compraParcelada.cartaoId, categoriaId: t.compraParcelada.categoriaId })
    .from(t.compraParcelada)
    .where(and(eq(t.compraParcelada.id, compraId), eq(t.compraParcelada.usuarioId, usuarioId)));
  if (!c) return null;
  const linhas = await db.select().from(t.parcela).where(eq(t.parcela.compraId, c.id)).orderBy(asc(t.parcela.numero));
  return {
    id: c.id,
    descricao: c.descricao,
    cartaoId: c.cartaoId,
    categoriaId: c.categoriaId ?? undefined,
    parcelas: linhas.map((p) => ({
      numero: p.numero,
      total: p.total,
      mes: p.mes,
      valor: p.valor,
      situacao: p.situacao,
      jaNoSaldoInicial: p.jaNoSaldoInicial,
      ordem: p.ordem ?? undefined,
      ...(p.provisaoId && p.provisaoMes ? { provisao: { provisaoId: p.provisaoId, mes: p.provisaoMes } } : {}),
    })),
  };
}

/** P04: lê a compra para a tela montar a prévia da edição. */
export async function lerParcelamento(entrada: { compraId: string }): Promise<Resultado<CompraParcelada>> {
  const usuario = await exigirUsuario();
  if (!z.object({ compraId: z.string().min(1).max(64) }).safeParse(entrada).success) return falha("Pedido inválido.");
  const compra = await compraParaMotor(usuario.id, entrada.compraId);
  return compra ? ok(compra) : falha("Essa compra não existe mais.");
}

const edicaoSchema = z.object({
  compraId: z.string().min(1).max(64),
  descricao: z.string().trim().min(1, "Preencha a descrição.").max(120),
  quantidade: z.number().int().min(1, "Use pelo menos 1 parcela.").max(72, "Use até 72 parcelas."),
  valor: z.discriminatedUnion("tipo", [
    z.object({ tipo: z.literal("total"), centavos: z.number().int().min(0) }),
    z.object({ tipo: z.literal("parcela"), centavos: z.number().int().min(0) }),
  ]),
  cartaoId: z.string().min(1).max(64),
  /** A categoria vale para todas as parcelas (não muda saldo nenhum, só "Para onde vai o dinheiro"). */
  categoriaId: z.string().min(1).max(64).optional(),
  /** Mês da fatura da primeira parcela; todas andam juntas (RM51). */
  mesPrimeiraFatura: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/).optional(),
});

/** P04 (RM51): edita número de parcelas, valor, cartão, mês, descrição e categoria. Pagas não mudam; o motor decide o resto. */
export async function editarCompraParcelada(entrada: z.input<typeof edicaoSchema>): Promise<Resultado<{ mudadas: number }>> {
  const usuario = await exigirUsuario();
  const v = edicaoSchema.safeParse(entrada);
  if (!v.success) return falha(v.error.issues[0]?.message ?? "Confira os campos.");
  const d = v.data;
  const antes = await compraParaMotor(usuario.id, d.compraId);
  if (!antes) return falha("Essa compra não existe mais.");
  if (d.cartaoId !== antes.cartaoId) {
    const [cartao] = await db.select({ id: t.cartao.id }).from(t.cartao).where(and(eq(t.cartao.id, d.cartaoId), eq(t.cartao.usuarioId, usuario.id)));
    if (!cartao) return falha("Cartão não encontrado.");
  }
  if (d.categoriaId && d.categoriaId !== antes.categoriaId) {
    const [categoria] = await db
      .select({ id: t.categoria.id })
      .from(t.categoria)
      .where(and(eq(t.categoria.id, d.categoriaId), eq(t.categoria.usuarioId, usuario.id)));
    if (!categoria) return falha("Categoria não encontrada.");
  }
  if (d.mesPrimeiraFatura) {
    const conta = await obterConta(usuario.id);
    if (conta && compararMeses(d.mesPrimeiraFatura, conta.mesInicio) < 0) return falha("Esse mês é anterior ao início do seu uso.");
  }
  const r = editarParcelamento(antes, {
    quantidade: d.quantidade,
    valor: d.valor.tipo === "total" ? { valorTotal: d.valor.centavos } : { valorParcela: d.valor.centavos },
    cartaoId: d.cartaoId,
    mesPrimeiraFatura: d.mesPrimeiraFatura,
  });
  if (!r.ok) return falha(r.motivo);
  const depois = r.compra;
  const fixa = (p: (typeof depois.parcelas)[number]) => p.situacao === "paga" || Boolean(p.jaNoSaldoInicial);
  // Mudou de mês ou de cartão e a compra abatia de provisões: cada parcela volta a abater da provisão do mês da
  // sua nova fatura, pela mesma escolha do lançamento (RM46).
  const perdeuLigacao = antes.parcelas.some((p) => p.provisao) && !depois.parcelas.some((p) => p.provisao);
  if (perdeuLigacao) {
    const abertas = depois.parcelas.filter((p) => !fixa(p));
    const novas = await provisoesDasParcelas(usuario.id, depois.cartaoId, abertas.map((p) => p.mes), {
      descricao: d.descricao,
      categoriaId: d.categoriaId ?? antes.categoriaId,
    });
    for (const p of abertas) {
      const provisaoId = novas.get(p.mes);
      if (provisaoId) p.provisao = { provisaoId, mes: p.mes };
    }
  }

  await db.transaction(async (tx) => {
    await tx
      .update(t.compraParcelada)
      .set({ descricao: d.descricao, cartaoId: depois.cartaoId, ...(d.categoriaId ? { categoriaId: d.categoriaId } : {}) })
      .where(eq(t.compraParcelada.id, antes.id));
    // As não pagas são regravadas como o motor devolveu (valor, mês, ligação com provisão e ordem).
    await tx.delete(t.parcela).where(and(eq(t.parcela.compraId, antes.id), ne(t.parcela.situacao, "paga"), eq(t.parcela.jaNoSaldoInicial, false)));
    const abertas = depois.parcelas.filter((p) => !fixa(p));
    if (abertas.length) {
      await tx.insert(t.parcela).values(
        abertas.map((p) => ({
          compraId: antes.id,
          numero: p.numero,
          total: p.total,
          mes: p.mes,
          valor: p.valor,
          situacao: p.situacao,
          provisaoId: p.provisao?.provisaoId ?? null,
          provisaoMes: p.provisao?.mes ?? null,
          ordem: p.ordem ?? null,
        })),
      );
    }
    // As pagas só mudam o rótulo ("3/8").
    await tx.update(t.parcela).set({ total: d.quantidade }).where(eq(t.parcela.compraId, antes.id));
  });
  registrarEvento(usuario.id, "lancamento_editado", "parcelada");
  refresh();
  return ok({ mudadas: previaDaEdicao(antes, depois).mudadas });
}
