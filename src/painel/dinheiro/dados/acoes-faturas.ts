"use server";

import { and, eq, inArray, ne } from "drizzle-orm";
import { refresh } from "next/cache";
import { z } from "zod";
import { expandirRecorrente, marcarOcorrencia, mesNoIntervalo } from "@/painel/dinheiro/motor";
import type { Resultado } from "./acoes";
import { db } from "./db";
import { registrarEvento } from "./eventos";
import { carregarMolde, gravarMolde } from "./moldes";
import * as t from "./schema";
import { exigirUsuario } from "./sessao";

/**
 * Fatura paga (P06): marca como pagos todos os itens daquela fatura (compras, parcelas e assinaturas)
 * e encerra as provisões do cartão naquele mês, porque a fatura já é definitiva (RM48).
 */
/** O que um "Fatura paga" mudou, para o Desfazer devolver exatamente o estado anterior. */
export type DesfazerFatura = {
  cartaoId: string;
  mes: string;
  lancamentos: string[];
  parcelas: { compraId: string; numero: number }[];
  /** Exceção de cada assinatura naquele mês antes de marcar (null: não havia). */
  recorrentes: { id: string; antes: { valor: number | null; removida: boolean; situacao: "prevista" | "paga" | "recebida" | null; jaNoSaldoInicial: boolean } | null }[];
  /** Se cada provisão do cartão já estava encerrada no mês. */
  provisoes: { id: string; encerrada: boolean }[];
};

const entradaSchema = z.object({ cartaoId: z.string().min(1), mes: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/) });

export async function pagarFatura(entrada: { cartaoId: string; mes: string }): Promise<Resultado<{ itens: number; desfazer: DesfazerFatura }>> {
  const usuario = await exigirUsuario();
  const v = entradaSchema.safeParse(entrada);
  if (!v.success) return { ok: false, erro: "Fatura inválida." };
  const { cartaoId, mes } = v.data;
  const [cartao] = await db.select({ id: t.cartao.id }).from(t.cartao).where(and(eq(t.cartao.id, cartaoId), eq(t.cartao.usuarioId, usuario.id)));
  if (!cartao) return { ok: false, erro: "Esse cartão não existe mais." };

  const recorrentes = await db
    .select({ id: t.recorrente.id })
    .from(t.recorrente)
    .where(and(eq(t.recorrente.usuarioId, usuario.id), eq(t.recorrente.cartaoId, cartaoId)));
  const compras = await db
    .select({ id: t.compraParcelada.id })
    .from(t.compraParcelada)
    .where(and(eq(t.compraParcelada.usuarioId, usuario.id), eq(t.compraParcelada.cartaoId, cartaoId)));
  const provisoes = await db
    .select({ id: t.provisao.id, mesInicio: t.provisao.mesInicio, mesFim: t.provisao.mesFim })
    .from(t.provisao)
    .where(and(eq(t.provisao.usuarioId, usuario.id), eq(t.provisao.cartaoId, cartaoId)));

  const desfazer = await db.transaction(async (tx) => {
    const registro: DesfazerFatura = { cartaoId, mes, lancamentos: [], parcelas: [], recorrentes: [], provisoes: [] };
    // Só o que ainda não estava pago muda (e é o que o Desfazer devolve).
    const lancamentos = await tx
      .update(t.lancamento)
      .set({ situacao: "paga" })
      .where(and(eq(t.lancamento.usuarioId, usuario.id), eq(t.lancamento.cartaoId, cartaoId), eq(t.lancamento.mes, mes), ne(t.lancamento.situacao, "paga")))
      .returning({ id: t.lancamento.id });
    registro.lancamentos = lancamentos.map((l) => l.id);
    if (compras.length) {
      const parcelas = await tx
        .update(t.parcela)
        .set({ situacao: "paga" })
        .where(and(inArray(t.parcela.compraId, compras.map((c) => c.id)), eq(t.parcela.mes, mes), ne(t.parcela.situacao, "paga")))
        .returning({ compraId: t.parcela.compraId, numero: t.parcela.numero });
      registro.parcelas = parcelas;
    }
    for (const r of recorrentes) {
      const atual = await carregarMolde(usuario.id, r.id, tx);
      if (!atual) continue;
      const [ocorrencia] = expandirRecorrente(atual.molde, [mes]);
      if (!ocorrencia || ocorrencia.situacao !== "prevista") continue;
      const [antes] = await tx
        .select({ valor: t.recorrenteExcecao.valor, removida: t.recorrenteExcecao.removida, situacao: t.recorrenteExcecao.situacao, jaNoSaldoInicial: t.recorrenteExcecao.jaNoSaldoInicial })
        .from(t.recorrenteExcecao)
        .where(and(eq(t.recorrenteExcecao.recorrenteId, r.id), eq(t.recorrenteExcecao.mes, mes)));
      await gravarMolde(tx, usuario.id, marcarOcorrencia(atual.molde, mes, "paga"), atual.diaVencimento);
      registro.recorrentes.push({ id: r.id, antes: antes ?? null });
    }
    for (const p of provisoes.filter((p) => mesNoIntervalo(mes, p.mesInicio, p.mesFim ?? undefined))) {
      const [antes] = await tx
        .select({ encerrada: t.provisaoExcecao.encerrada })
        .from(t.provisaoExcecao)
        .where(and(eq(t.provisaoExcecao.provisaoId, p.id), eq(t.provisaoExcecao.mes, mes)));
      await tx
        .insert(t.provisaoExcecao)
        .values({ provisaoId: p.id, mes, encerrada: true })
        .onConflictDoUpdate({ target: [t.provisaoExcecao.provisaoId, t.provisaoExcecao.mes], set: { encerrada: true } });
      registro.provisoes.push({ id: p.id, encerrada: antes?.encerrada ?? false });
    }
    return registro;
  });
    registrarEvento(usuario.id, "fatura_paga");

  refresh();
  const itens = desfazer.lancamentos.length + desfazer.parcelas.length + desfazer.recorrentes.length;
  return { ok: true, dados: { itens, desfazer } };
}

const desfazerSchema = z.object({
  cartaoId: z.string().min(1),
  mes: entradaSchema.shape.mes,
  lancamentos: z.array(z.string()).max(2000),
  parcelas: z.array(z.object({ compraId: z.string(), numero: z.number().int() })).max(2000),
  recorrentes: z
    .array(
      z.object({
        id: z.string(),
        antes: z.object({ valor: z.number().int().nullable(), removida: z.boolean(), situacao: z.enum(["prevista", "paga", "recebida"]).nullable(), jaNoSaldoInicial: z.boolean() }).nullable(),
      }),
    )
    .max(500),
  provisoes: z.array(z.object({ id: z.string(), encerrada: z.boolean() })).max(500),
});

/** Desfazer do "Fatura paga": devolve cada item ao estado de antes. Tudo filtrado pelo usuário logado. */
export async function desfazerPagarFatura(entrada: DesfazerFatura): Promise<Resultado> {
  const usuario = await exigirUsuario();
  const v = desfazerSchema.safeParse(entrada);
  if (!v.success) return { ok: false, erro: "Não deu para desfazer." };
  const d = v.data;
  await db.transaction(async (tx) => {
    if (d.lancamentos.length) {
      await tx
        .update(t.lancamento)
        .set({ situacao: "prevista" })
        .where(and(eq(t.lancamento.usuarioId, usuario.id), inArray(t.lancamento.id, d.lancamentos), eq(t.lancamento.mes, d.mes)));
    }
    const compras = (
      await tx.select({ id: t.compraParcelada.id }).from(t.compraParcelada).where(eq(t.compraParcelada.usuarioId, usuario.id))
    ).map((c) => c.id);
    for (const p of d.parcelas.filter((p) => compras.includes(p.compraId))) {
      await tx
        .update(t.parcela)
        .set({ situacao: "prevista" })
        .where(and(eq(t.parcela.compraId, p.compraId), eq(t.parcela.numero, p.numero), eq(t.parcela.mes, d.mes)));
    }
    for (const r of d.recorrentes) {
      const [dono] = await tx
        .select({ id: t.recorrente.id })
        .from(t.recorrente)
        .where(and(eq(t.recorrente.id, r.id), eq(t.recorrente.usuarioId, usuario.id)));
      if (!dono) continue;
      const chave = and(eq(t.recorrenteExcecao.recorrenteId, r.id), eq(t.recorrenteExcecao.mes, d.mes));
      if (r.antes) await tx.update(t.recorrenteExcecao).set(r.antes).where(chave);
      else await tx.delete(t.recorrenteExcecao).where(chave);
    }
    for (const p of d.provisoes) {
      const [dono] = await tx
        .select({ id: t.provisao.id })
        .from(t.provisao)
        .where(and(eq(t.provisao.id, p.id), eq(t.provisao.usuarioId, usuario.id)));
      if (!dono) continue;
      await tx
        .update(t.provisaoExcecao)
        .set({ encerrada: p.encerrada })
        .where(and(eq(t.provisaoExcecao.provisaoId, p.id), eq(t.provisaoExcecao.mes, d.mes)));
    }
  });
  refresh();
  return { ok: true, dados: undefined };
}

/**
 * Fatura paga por engano, ou paga e depois estornada no banco: volta tudo para previsto
 * (compras, parcelas e assinaturas do cartão naquele mês) e reabre as provisões do cartão.
 */
export async function reabrirFatura(entrada: { cartaoId: string; mes: string }): Promise<Resultado> {
  const usuario = await exigirUsuario();
  const v = entradaSchema.safeParse(entrada);
  if (!v.success) return { ok: false, erro: "Fatura inválida." };
  const { cartaoId, mes } = v.data;
  const [cartao] = await db.select({ id: t.cartao.id }).from(t.cartao).where(and(eq(t.cartao.id, cartaoId), eq(t.cartao.usuarioId, usuario.id)));
  if (!cartao) return { ok: false, erro: "Esse cartão não existe mais." };
  const recorrentes = await db
    .select({ id: t.recorrente.id })
    .from(t.recorrente)
    .where(and(eq(t.recorrente.usuarioId, usuario.id), eq(t.recorrente.cartaoId, cartaoId)));
  const compras = await db
    .select({ id: t.compraParcelada.id })
    .from(t.compraParcelada)
    .where(and(eq(t.compraParcelada.usuarioId, usuario.id), eq(t.compraParcelada.cartaoId, cartaoId)));
  const provisoes = await db.select({ id: t.provisao.id }).from(t.provisao).where(and(eq(t.provisao.usuarioId, usuario.id), eq(t.provisao.cartaoId, cartaoId)));

  await db.transaction(async (tx) => {
    await tx
      .update(t.lancamento)
      .set({ situacao: "prevista" })
      .where(and(eq(t.lancamento.usuarioId, usuario.id), eq(t.lancamento.cartaoId, cartaoId), eq(t.lancamento.mes, mes)));
    if (compras.length) {
      await tx
        .update(t.parcela)
        .set({ situacao: "prevista" })
        .where(and(inArray(t.parcela.compraId, compras.map((c) => c.id)), eq(t.parcela.mes, mes)));
    }
    for (const r of recorrentes) {
      const atual = await carregarMolde(usuario.id, r.id, tx);
      if (!atual) continue;
      const [ocorrencia] = expandirRecorrente(atual.molde, [mes]);
      if (!ocorrencia || ocorrencia.situacao === "prevista") continue;
      await gravarMolde(tx, usuario.id, marcarOcorrencia(atual.molde, mes, "prevista"), atual.diaVencimento);
    }
    if (provisoes.length) {
      await tx
        .update(t.provisaoExcecao)
        .set({ encerrada: false })
        .where(and(inArray(t.provisaoExcecao.provisaoId, provisoes.map((p) => p.id)), eq(t.provisaoExcecao.mes, mes)));
    }
  });
  refresh();
  return { ok: true, dados: undefined };
}
