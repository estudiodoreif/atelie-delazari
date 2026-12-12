"use server";

import { and, eq, isNull } from "drizzle-orm";
import { refresh } from "next/cache";
import { z } from "zod";
import { PALETA_CATEGORIAS, normalizarDescricao, sugerirCategoriaPorRegra } from "@/painel/dinheiro/lib/categorias";
import type { Resultado } from "./acoes";
import { garantirCategoriasPadrao } from "./categorias-padrao";
import { db } from "./db";
import * as t from "./schema";
import { exigirUsuario } from "./sessao";

// Categorias (M9, T45): lista curta e editável; a categoria nunca impede salvar um lançamento.

const ok = <T,>(dados: T): Resultado<T> => ({ ok: true, dados });
const falha = (erro: string, campos?: Record<string, string>): Resultado<never> => ({ ok: false, erro, campos });
const nomeSchema = z.string().trim().min(1, "Dê um nome à categoria.").max(40, "Use até 40 caracteres.");

async function minha(usuarioId: string, id: string) {
  const [c] = await db.select().from(t.categoria).where(and(eq(t.categoria.id, id), eq(t.categoria.usuarioId, usuarioId)));
  return c ?? null;
}

export async function criarCategoria(entrada: { nome: string }): Promise<Resultado<{ id: string; nome: string; cor: number | null }>> {
  const usuario = await exigirUsuario();
  const v = nomeSchema.safeParse(entrada.nome);
  if (!v.success) return falha("Confira o nome.", { nome: v.error.issues[0].message });
  const todas = await db.select().from(t.categoria).where(eq(t.categoria.usuarioId, usuario.id));
  if (todas.some((c) => c.nome.toLowerCase() === v.data.toLowerCase())) return falha("Confira o nome.", { nome: "Já existe uma categoria com esse nome." });
  // A cor segue a categoria: usa a primeira posição livre da paleta; sem posição livre, fica em cinza.
  const usadas = new Set(todas.filter((c) => !c.oculta).map((c) => c.cor));
  const cor = PALETA_CATEGORIAS.map((_, i) => i + 1).find((n) => !usadas.has(n)) ?? null;
  const [nova] = await db.insert(t.categoria).values({ usuarioId: usuario.id, nome: v.data, cor }).returning({ id: t.categoria.id, nome: t.categoria.nome, cor: t.categoria.cor });
  refresh();
  return ok(nova);
}

export async function renomearCategoria(entrada: { id: string; nome: string }): Promise<Resultado> {
  const usuario = await exigirUsuario();
  const v = nomeSchema.safeParse(entrada.nome);
  if (!v.success) return falha("Confira o nome.", { nome: v.error.issues[0].message });
  if (!(await minha(usuario.id, entrada.id))) return falha("Essa categoria não existe mais.");
  await db.update(t.categoria).set({ nome: v.data }).where(and(eq(t.categoria.id, entrada.id), eq(t.categoria.usuarioId, usuario.id)));
  refresh();
  return ok(undefined);
}

/** Esconder mantém os lançamentos antigos com a categoria; ela só some das opções. "Outros" não se esconde. */
export async function alternarCategoriaOculta(entrada: { id: string }): Promise<Resultado> {
  const usuario = await exigirUsuario();
  // Dados vindos do navegador: tipo, tamanho e formato antes de qualquer consulta.
  if (!z.object({ id: z.string().min(1).max(64) }).safeParse(entrada).success) return falha("Pedido inválido.");
  const c = await minha(usuario.id, entrada.id);
  if (!c) return falha("Essa categoria não existe mais.");
  if (c.nome === "Outros") return falha("A categoria Outros não pode ser escondida.");
  await db.update(t.categoria).set({ oculta: !c.oculta }).where(eq(t.categoria.id, c.id));
  refresh();
  return ok(undefined);
}

/** Do ateliê ou da casa (12/12/2026): troca o lado da categoria. Os gastos dela mudam de lado junto. */
export async function alternarLadoDaCategoria(entrada: { id: string }): Promise<Resultado> {
  const usuario = await exigirUsuario();
  if (!z.object({ id: z.string().min(1).max(64) }).safeParse(entrada).success) return falha("Pedido inválido.");
  const c = await minha(usuario.id, entrada.id);
  if (!c) return falha("Essa categoria não existe mais.");
  await db.update(t.categoria).set({ lado: c.lado === "atelie" ? "casa" : "atelie" }).where(eq(t.categoria.id, c.id));
  refresh();
  return ok(undefined);
}

/** Aplica uma categoria a tudo o que tem a mesma descrição: lançamentos, contas fixas e compras parceladas. */
export async function categorizarDescricao(entrada: { descricao: string; categoriaId: string | null }): Promise<Resultado<{ itens: number }>> {
  const usuario = await exigirUsuario();
  // Dados vindos do navegador: tipo, tamanho e formato antes de qualquer consulta.
  if (!z.object({ descricao: z.string().min(1).max(120), categoriaId: z.string().min(1).max(64).nullable() }).safeParse(entrada).success) return falha("Pedido inválido.");
  if (entrada.categoriaId && !(await minha(usuario.id, entrada.categoriaId))) return falha("Essa categoria não existe mais.");
  const alvo = normalizarDescricao(entrada.descricao);
  const n = await db.transaction(async (tx) => {
    let total = 0;
    for (const tabela of [t.lancamento, t.recorrente, t.compraParcelada] as const) {
      const linhas = await tx.select({ id: tabela.id, descricao: tabela.descricao }).from(tabela).where(eq(tabela.usuarioId, usuario.id));
      for (const l of linhas.filter((l) => normalizarDescricao(l.descricao) === alvo)) {
        await tx.update(tabela).set({ categoriaId: entrada.categoriaId }).where(eq(tabela.id, l.id));
        total++;
      }
    }
    return total;
  });
  refresh();
  return ok({ itens: n });
}

/** Sugere a categoria pelas palavras da descrição, só onde ainda não há categoria. Nada já escolhido é alterado. */
export async function categorizarAutomaticamente(): Promise<Resultado<{ itens: number }>> {
  const usuario = await exigirUsuario();
  await garantirCategoriasPadrao(usuario.id);
  const categorias = await db.select().from(t.categoria).where(eq(t.categoria.usuarioId, usuario.id));
  const porNome = new Map(categorias.map((c) => [c.nome, c.id]));
  const n = await db.transaction(async (tx) => {
    let total = 0;
    for (const tabela of [t.lancamento, t.recorrente, t.compraParcelada] as const) {
      const linhas = await tx
        .select({ id: tabela.id, descricao: tabela.descricao })
        .from(tabela)
        .where(and(eq(tabela.usuarioId, usuario.id), isNull(tabela.categoriaId)));
      for (const l of linhas) {
        const nome = sugerirCategoriaPorRegra(l.descricao);
        const id = nome ? porNome.get(nome) : undefined;
        if (!id) continue;
        await tx.update(tabela).set({ categoriaId: id }).where(eq(tabela.id, l.id));
        total++;
      }
    }
    return total;
  });
  refresh();
  return ok({ itens: n });
}
