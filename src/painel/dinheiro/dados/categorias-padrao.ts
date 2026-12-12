import "server-only";
import { eq } from "drizzle-orm";
import { CATEGORIAS_PADRAO } from "@/painel/dinheiro/lib/categorias";
import { db } from "./db";
import * as t from "./schema";

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

/** Cria a lista padrão de categorias (M9) para quem ainda não tem nenhuma. Idempotente. */
export async function garantirCategoriasPadrao(usuarioId: string, tx: Tx | typeof db = db) {
  const existentes = await tx.select({ id: t.categoria.id }).from(t.categoria).where(eq(t.categoria.usuarioId, usuarioId)).limit(1);
  if (existentes.length) return;
  await tx
    .insert(t.categoria)
    .values(CATEGORIAS_PADRAO.map((c) => ({ usuarioId, nome: c.nome, cor: c.cor, lado: c.lado })))
    .onConflictDoNothing();
}
