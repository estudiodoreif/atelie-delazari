import "server-only";
import { and, eq } from "drizzle-orm";
import type { Recorrente } from "@/painel/dinheiro/motor";
import { db } from "./db";
import * as t from "./schema";

// Carregar e gravar moldes de recorrentes. Módulo interno (não é Server Action): quem chama já conferiu o usuário.

export type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

export async function carregarMolde(usuarioId: string, id: string, tx: Tx | typeof db = db): Promise<{ molde: Recorrente; diaVencimento: number | null } | null> {
  const [r] = await tx.select().from(t.recorrente).where(and(eq(t.recorrente.id, id), eq(t.recorrente.usuarioId, usuarioId)));
  if (!r) return null;
  const excecoes = await tx.select().from(t.recorrenteExcecao).where(eq(t.recorrenteExcecao.recorrenteId, id));
  const base = {
    id: r.id,
    descricao: r.descricao,
    valor: r.valor,
    mesInicio: r.mesInicio,
    mesFim: r.mesFim ?? undefined,
    categoriaId: r.categoriaId ?? undefined,
    excecoes: excecoes.map((e) => ({
      mes: e.mes,
      valor: e.valor ?? undefined,
      removida: e.removida,
      situacao: e.situacao ?? undefined,
      jaNoSaldoInicial: e.jaNoSaldoInicial,
    })),
  };
  const molde: Recorrente =
    r.natureza === "despesa"
      ? { ...base, natureza: "despesa", forma: r.forma === "cartao" ? { tipo: "cartao", cartaoId: r.cartaoId! } : { tipo: r.forma! } }
      : { ...base, natureza: "receita", tipoReceita: r.tipoReceita! };
  return { molde, diaVencimento: r.diaVencimento };
}

/** Grava o molde (cria ou atualiza) e substitui as exceções dele. */
export async function gravarMolde(tx: Tx, usuarioId: string, molde: Recorrente, diaVencimento: number | null) {
  const linha = {
    usuarioId,
    natureza: molde.natureza,
    descricao: molde.descricao,
    valor: molde.valor,
    mesInicio: molde.mesInicio,
    mesFim: molde.mesFim ?? null,
    forma: molde.natureza === "despesa" ? molde.forma.tipo : null,
    cartaoId: molde.natureza === "despesa" && molde.forma.tipo === "cartao" ? molde.forma.cartaoId : null,
    tipoReceita: molde.natureza === "receita" ? molde.tipoReceita : null,
    categoriaId: molde.categoriaId ?? null,
    diaVencimento,
  };
  await tx.insert(t.recorrente).values({ id: molde.id, ...linha }).onConflictDoUpdate({ target: t.recorrente.id, set: linha });
  await tx.delete(t.recorrenteExcecao).where(eq(t.recorrenteExcecao.recorrenteId, molde.id));
  if (molde.excecoes.length) {
    await tx.insert(t.recorrenteExcecao).values(
      molde.excecoes.map((e) => ({
        recorrenteId: molde.id,
        mes: e.mes,
        valor: e.valor ?? null,
        removida: e.removida ?? false,
        situacao: e.situacao ?? null,
        jaNoSaldoInicial: e.jaNoSaldoInicial ?? false,
      })),
    );
  }
}

