"use server";

import { eq } from "drizzle-orm";
import { refresh } from "next/cache";
import type { Resultado } from "./acoes";
import { lerBackup, restaurarBackup } from "./backup";
import { db } from "./db";
import * as t from "./schema";
import { exigirUsuario } from "./sessao";

const LIMITE = 4 * 1024 * 1024;

/** Restaura um backup na conta logada, substituindo todos os dados financeiros dela (o login não muda). */
export async function restaurar(entrada: { conteudo: string }): Promise<Resultado<{ lancamentos: number }>> {
  const usuario = await exigirUsuario();
  if (typeof entrada.conteudo !== "string" || entrada.conteudo.length > LIMITE) return { ok: false, erro: "Arquivo grande demais para um backup." };
  const lido = lerBackup(entrada.conteudo);
  if (!lido.ok) return { ok: false, erro: lido.erro };
  await restaurarBackup(usuario.id, lido.backup);
  refresh();
  return { ok: true, dados: { lancamentos: lido.backup.lancamentos.length } };
}

/**
 * Recomeçar as finanças (12/12/2026): apaga tudo desta conta nas Finanças (conta, lançamentos, cartões,
 * categorias, contas fixas, investimentos), para começar de novo pelo extrato. A tela pede antes o backup.
 * Os recebimentos dos pedidos voltam sozinhos quando a conta nova é criada (acoes-extrato.ts).
 */
export async function recomecarFinancas(entrada: { confirmo: true }): Promise<Resultado<null>> {
  const usuario = await exigirUsuario();
  if (entrada?.confirmo !== true) return { ok: false, erro: "Confirme para recomeçar." };
  await db.transaction(async (tx) => {
    for (const tabela of [t.movimentoInvestimento, t.investimento, t.lancamento, t.receita, t.recebimentoPJ, t.ajuste, t.conferencia, t.compraParcelada, t.recorrente, t.provisao, t.cartao, t.categoria, t.conta] as const) {
      await tx.delete(tabela).where(eq(tabela.usuarioId, usuario.id));
    }
  });
  refresh();
  return { ok: true, dados: null };
}
