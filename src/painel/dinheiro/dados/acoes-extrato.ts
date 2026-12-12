"use server";

import config from "@payload-config";
import { getPayload } from "payload";
import { sincronizarTodosOsPedidos } from "@/painel/financas-do-atelie";
import { eq } from "drizzle-orm";
import { refresh } from "next/cache";
import { z } from "zod";
import { CATEGORIAS_PADRAO } from "@/painel/dinheiro/lib/categorias";
import { dataDeHoje, mesDeHoje } from "@/painel/dinheiro/lib/formato";
import { somarMeses } from "@/painel/dinheiro/motor";
import type { Resultado } from "./acoes";
import { db } from "./db";
import { registrarEvento } from "./eventos";
import * as t from "./schema";
import { exigirUsuario } from "./sessao";

/**
 * Onboarding do Planej (docs/importacao-extrato.md, "A gravação"): grava, numa transação só, o que a pessoa
 * confirmou na revisão do extrato. O arquivo nunca chega aqui: só a proposta revisada, sem descrições originais
 * além do nome que ela aprovou. Recusa se a conta já existe (as contas em uso não passam pela importação).
 *
 * O mês de início é o mês atual e o saldo inicial é o de hoje (RM44). O que o extrato já mostra no mês atual entra
 * "já no saldo inicial" (RM45, CB47): ocorrências de recorrentes e lançamentos do dia a dia. As reservas do mês
 * atual ficam só com o restante (CI10), e a da fatura paga neste mês começa no seguinte.
 */

const centavos = z.number().int().refine(Number.isSafeInteger);
const positivo = centavos.refine((v) => v > 0, "Valor inválido.");
const dia = z.number().int().min(1).max(31);
const texto = (max = 80) => z.string().trim().min(1).max(max);
const categoria = z.enum(CATEGORIAS_PADRAO.map((c) => c.nome) as [string, ...string[]]).optional();

const propostaSchema = z.object({
  nomeConta: texto(40),
  saldo: centavos,
  formato: z.enum(["ofx", "csv"]),
  entradas: z.array(z.object({ descricao: texto(), valor: positivo, dia, tipoReceita: z.enum(["salario", "outras"]), jaNoMes: z.boolean() })).max(30),
  fixas: z.array(z.object({ descricao: texto(), valor: positivo, dia, categoria, jaNoMes: z.boolean() })).max(60),
  cartoes: z.array(z.object({ nome: texto(40), diaVencimento: dia, faturaMedia: centavos.min(0), pagaNesteMes: z.boolean() })).max(10),
  diaADia: z.array(z.object({ categoria: z.enum(CATEGORIAS_PADRAO.map((c) => c.nome) as [string, ...string[]]), mediaMensal: positivo, restanteNoMes: centavos.min(0) })).max(20),
  lancamentosDoMes: z
    .array(z.object({ descricao: texto(), valor: positivo, data: z.string().regex(/^\d{4}-\d{2}-\d{2}$/), categoria }))
    .max(400),
});

export type PropostaConfirmada = z.input<typeof propostaSchema>;

export async function configurarPorExtrato(entrada: PropostaConfirmada): Promise<Resultado> {
  const usuario = await exigirUsuario();
  const r = propostaSchema.safeParse(entrada);
  if (!r.success) return { ok: false, erro: "Algum valor da revisão está inválido. Confira e tente de novo." };
  const p = r.data;
  const mes = mesDeHoje();
  const proximo = somarMeses(mes, 1);
  const hoje = dataDeHoje();

  try {
    await db.transaction(async (tx) => {
      const existe = await tx.select({ id: t.conta.usuarioId }).from(t.conta).where(eq(t.conta.usuarioId, usuario.id)).limit(1);
      if (existe.length) throw new ErroConhecido("Sua conta já está configurada.");

      await tx.insert(t.conta).values({
        usuarioId: usuario.id,
        nome: p.nomeConta,
        saldoInicial: p.saldo,
        mesInicio: mes,
        primeiroUsoConcluido: true,
        tourVisto: true,
      });

      // As categorias padrão, com os ids para ligar contas, reservas e lançamentos.
      const existentes = await tx.select({ id: t.categoria.id, nome: t.categoria.nome }).from(t.categoria).where(eq(t.categoria.usuarioId, usuario.id));
      const faltam = CATEGORIAS_PADRAO.filter((c) => !existentes.some((e) => e.nome === c.nome));
      const novas = faltam.length
        ? await tx
            .insert(t.categoria)
            .values(faltam.map((c) => ({ usuarioId: usuario.id, nome: c.nome, cor: c.cor, lado: c.lado })))
            .returning({ id: t.categoria.id, nome: t.categoria.nome })
        : [];
      const idCategoria = new Map([...existentes, ...novas].map((c) => [c.nome, c.id]));
      const cat = (nome?: string) => (nome ? (idCategoria.get(nome) ?? null) : null);

      for (const e of p.entradas) {
        const [rec] = await tx
          .insert(t.recorrente)
          .values({ usuarioId: usuario.id, natureza: "receita", descricao: e.descricao, valor: e.valor, mesInicio: mes, tipoReceita: e.tipoReceita, diaVencimento: e.dia })
          .returning({ id: t.recorrente.id });
        if (e.jaNoMes) await tx.insert(t.recorrenteExcecao).values({ recorrenteId: rec.id, mes, situacao: "recebida", jaNoSaldoInicial: true });
      }

      for (const f of p.fixas) {
        const [rec] = await tx
          .insert(t.recorrente)
          .values({ usuarioId: usuario.id, natureza: "despesa", descricao: f.descricao, valor: f.valor, mesInicio: mes, forma: "fixa", categoriaId: cat(f.categoria), diaVencimento: f.dia })
          .returning({ id: t.recorrente.id });
        if (f.jaNoMes) await tx.insert(t.recorrenteExcecao).values({ recorrenteId: rec.id, mes, situacao: "paga", jaNoSaldoInicial: true });
      }

      // Cartões: o cartão e a reserva da fatura média (o "teto do cartão", CB28). Paga neste mês, começa no seguinte.
      for (const c of p.cartoes) {
        const [cartao] = await tx
          .insert(t.cartao)
          .values({ usuarioId: usuario.id, nome: c.nome, diaVencimento: c.diaVencimento })
          .returning({ id: t.cartao.id });
        if (c.faturaMedia > 0) {
          // No cartão, o mês da reserva é o da fatura: a de out vence em out.
          await tx.insert(t.provisao).values({
            usuarioId: usuario.id,
            nome: `Fatura do ${c.nome}`,
            estimado: c.faturaMedia,
            mesInicio: c.pagaNesteMes ? proximo : mes,
            forma: "cartao",
            cartaoId: cartao.id,
          });
        }
      }

      // Dia a dia: uma reserva mensal por categoria; no mês atual, só o restante (CI10).
      for (const g of p.diaADia) {
        const [prov] = await tx
          .insert(t.provisao)
          .values({ usuarioId: usuario.id, nome: g.categoria === "Outros" ? "Outros gastos" : g.categoria, estimado: g.mediaMensal, mesInicio: mes, forma: "debito", categoriaId: cat(g.categoria) })
          .returning({ id: t.provisao.id });
        if (g.restanteNoMes !== g.mediaMensal) await tx.insert(t.provisaoExcecao).values({ provisaoId: prov.id, mes, estimado: g.restanteNoMes });
      }

      // O que já saiu neste mês: aparece no Início e nas Últimas despesas, sem contar de novo (RM45).
      const doMes = p.lancamentosDoMes.filter((l) => l.data.startsWith(mes) && l.data <= hoje);
      if (doMes.length) {
        await tx.insert(t.lancamento).values(
          doMes.map((l) => ({
            usuarioId: usuario.id,
            descricao: l.descricao,
            valor: l.valor,
            mes,
            forma: "debito" as const,
            situacao: "paga" as const,
            categoriaId: cat(l.categoria),
            jaNoSaldoInicial: true,
            data: l.data,
          })),
        );
      }
    });
  } catch (e) {
    if (e instanceof ErroConhecido) return { ok: false, erro: e.message };
    return { ok: false, erro: "Não deu para começar suas finanças agora. Nada foi salvo. Tente de novo em instantes." };
  }

  registrarEvento(usuario.id, "extrato_importado", p.formato);
  // Sem refresh aqui: a tela "Tudo pronto" aparece primeiro, e o botão dela leva ao Início já atualizado.
  await trazerPedidos();
  // (Um refresh agora recarregaria /comecar, que redireciona quem já tem conta.)
  return { ok: true, dados: undefined };
}

/** Começar sem extrato (o banco não exporta, ou a pessoa prefere): só a conta e o saldo de hoje. */
export async function comecarSoComSaldo(entrada: { nomeConta: string; saldo: number }): Promise<Resultado> {
  const usuario = await exigirUsuario();
  const r = z.object({ nomeConta: texto(40), saldo: centavos }).safeParse(entrada);
  if (!r.success) return { ok: false, erro: "Confira o nome da conta e o saldo." };
  const existe = await db.select({ id: t.conta.usuarioId }).from(t.conta).where(eq(t.conta.usuarioId, usuario.id)).limit(1);
  if (existe.length) return { ok: false, erro: "Sua conta já está configurada." };
  await db.insert(t.conta).values({ usuarioId: usuario.id, nome: r.data.nomeConta, saldoInicial: r.data.saldo, mesInicio: mesDeHoje(), primeiroUsoConcluido: true, tourVisto: true });
  await db
    .insert(t.categoria)
    .values(CATEGORIAS_PADRAO.map((c) => ({ usuarioId: usuario.id, nome: c.nome, cor: c.cor, lado: c.lado })))
    .onConflictDoNothing();
  await trazerPedidos();
  refresh();
  return { ok: true, dados: undefined };
}

/** Quem começa as Finanças é o dono? Os pedidos que já estavam andando entram como recebimentos do ateliê. */
async function trazerPedidos() {
  try {
    const payload = await getPayload({ config });
    await sincronizarTodosOsPedidos(payload);
  } catch (e) {
    console.error("Não deu para trazer os pedidos para as Finanças", e);
  }
}

class ErroConhecido extends Error {}
