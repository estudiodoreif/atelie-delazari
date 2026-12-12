import type { Metadata } from "next";
import { and, eq } from "drizzle-orm";
import CalculadoraPreco from "@/painel/telas/CalculadoraPreco";
import { requireUser } from "@/painel/auth";
import { getProdutos } from "@/painel/dados";
import { db } from "@/painel/dinheiro/dados/db";
import * as t from "@/painel/dinheiro/dados/schema";
import { compararMeses } from "@/painel/dinheiro/motor";
import { mesDeHoje } from "@/painel/dinheiro/lib/formato";
import type { Guia } from "@/painel/guia/conteudo";

export const metadata: Metadata = { title: "Calcular preço" };

/**
 * A calculadora de preço (12/12/2026), da lição "Quanto cobrar por uma peça". Já vem com o que o painel sabe: a
 * meta da casa (o guia) e as contas fixas do ateliê deste mês (as recorrentes nas categorias do ateliê), para
 * sugerir o valor da hora. Só lê; nada aqui muda a peça sem a pessoa pedir.
 */
export default async function PrecoPage() {
  const { user } = await requireUser();
  const usuarioId = String(user.id);
  const mes = mesDeHoje();
  const [produtos, fixas] = await Promise.all([
    getProdutos(),
    db
      .select({ valor: t.recorrente.valor, mesInicio: t.recorrente.mesInicio, mesFim: t.recorrente.mesFim })
      .from(t.recorrente)
      .innerJoin(t.categoria, eq(t.categoria.id, t.recorrente.categoriaId))
      .where(and(eq(t.recorrente.usuarioId, usuarioId), eq(t.recorrente.natureza, "despesa"), eq(t.categoria.lado, "atelie"))),
  ]);
  const fixasDoAtelie = fixas
    .filter((f) => compararMeses(f.mesInicio, mes) <= 0 && (!f.mesFim || compararMeses(f.mesFim, mes) >= 0))
    .reduce((s, f) => s + Number(f.valor), 0);
  const metaCasa = (user as { guia?: Guia | null }).guia?.metaCasa ?? null;
  return (
    <CalculadoraPreco
      metaCasa={metaCasa}
      fixasDoAtelie={fixasDoAtelie}
      produtos={produtos.map((p) => ({ id: p.id, nome: p.nome, preco: p.preco, foto: p.foto }))}
    />
  );
}
