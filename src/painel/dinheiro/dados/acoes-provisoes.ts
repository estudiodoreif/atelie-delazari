"use server";

import { and, eq } from "drizzle-orm";
import { refresh } from "next/cache";
import { z } from "zod";
import { mesDeHoje } from "@/painel/dinheiro/lib/formato";
import { calcularProjecao, compararMeses, type FormaPagamento } from "@/painel/dinheiro/motor";
import type { Resultado } from "./acoes";
import { db } from "./db";
import { registrarEvento } from "./eventos";
import { carregarDadosMotor, obterConta } from "./leitura";
import * as t from "./schema";
import { exigirUsuario } from "./sessao";

// Provisões (M8): gastos certos de valor incerto (mercado, gasolina, ração). Ficam separadas das compras:
// não entram na fatura real, só no saldo (RM28 a RM32, RM38, RM47, RM48).

const ok = <T,>(dados: T): Resultado<T> => ({ ok: true, dados });
const falha = (erro: string, campos?: Record<string, string>): Resultado<never> => ({ ok: false, erro, campos });
const mesSchema = z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/, "Escolha um mês.");

function formaDoTexto(forma: string): FormaPagamento {
  return forma === "fixa" || forma === "debito" ? { tipo: forma } : { tipo: "cartao", cartaoId: forma };
}

async function cartaoDoUsuario(usuarioId: string, forma: FormaPagamento) {
  if (forma.tipo !== "cartao") return true;
  const [c] = await db.select({ id: t.cartao.id }).from(t.cartao).where(and(eq(t.cartao.id, forma.cartaoId), eq(t.cartao.usuarioId, usuarioId)));
  return Boolean(c);
}

async function provisaoDoUsuario(usuarioId: string, id: string) {
  const [p] = await db.select().from(t.provisao).where(and(eq(t.provisao.id, id), eq(t.provisao.usuarioId, usuarioId)));
  return p ?? null;
}

const provisaoSchema = z.object({
  id: z.string().optional(),
  nome: z.string().trim().min(1, "Preencha a descrição.").max(120),
  estimado: z.number().int().positive("Digite o valor estimado."),
  mes: mesSchema,
  /** "fixa", "debito" ou o id do cartão. No cartão, o mês é o da fatura (RM47). */
  forma: z.string().min(1),
  /** Repetir em todos os meses a partir deste (RM32). */
  repetir: z.boolean().default(false),
  /** Ao editar uma provisão que se repete: mudar só este mês ou todas. */
  escopo: z.enum(["mes", "todas"]).default("todas"),
  /** Converter um lançamento previsto em provisão: o lançamento sai e a provisão entra no lugar. */
  deLancamentoId: z.string().optional(),
  categoriaId: z.string().nullable().optional(),
});

export async function salvarProvisao(entrada: z.input<typeof provisaoSchema>): Promise<Resultado<{ id: string }>> {
  const usuario = await exigirUsuario();
  const v = provisaoSchema.safeParse(entrada);
  if (!v.success) {
    const campos: Record<string, string> = {};
    for (const i of v.error.issues) campos[String(i.path[0] ?? "geral")] ??= i.message;
    return falha("Confira os campos destacados.", campos);
  }
  const d = v.data;
  const conta = await obterConta(usuario.id);
  if (!conta) return falha("Configure sua conta primeiro.");
  if (compararMeses(d.mes, conta.mesInicio) < 0) return falha("Confira os campos destacados.", { mes: "Esse mês é anterior ao início do seu uso." });
  const forma = formaDoTexto(d.forma);
  if (!(await cartaoDoUsuario(usuario.id, forma))) return falha("Confira os campos destacados.", { forma: "Cartão não encontrado." });
  if (d.categoriaId) {
    const [c] = await db.select({ id: t.categoria.id }).from(t.categoria).where(and(eq(t.categoria.id, d.categoriaId), eq(t.categoria.usuarioId, usuario.id)));
    if (!c) return falha("Confira os campos destacados.", { categoria: "Categoria não encontrada." });
  }
  const colunasForma = {
    forma: forma.tipo,
    cartaoId: forma.tipo === "cartao" ? forma.cartaoId : null,
    ...(d.categoriaId !== undefined ? { categoriaId: d.categoriaId } : {}),
  };

  if (d.id) {
    const atual = await provisaoDoUsuario(usuario.id, d.id);
    if (!atual) return falha("Essa reserva não existe mais.");
    const repete = atual.mesFim !== atual.mesInicio;
    if (repete && d.escopo === "mes") {
      await db
        .insert(t.provisaoExcecao)
        .values({ provisaoId: d.id, mes: d.mes, estimado: d.estimado })
        .onConflictDoUpdate({ target: [t.provisaoExcecao.provisaoId, t.provisaoExcecao.mes], set: { estimado: d.estimado } });
    } else {
      await db
        .update(t.provisao)
        .set({ nome: d.nome, estimado: d.estimado, ...colunasForma, ...(repete ? {} : { mesInicio: d.mes, mesFim: d.mes }) })
        .where(and(eq(t.provisao.id, d.id), eq(t.provisao.usuarioId, usuario.id)));
    }
      registrarEvento(usuario.id, "lancamento_criado", "provisao");

    refresh();
    return ok({ id: d.id });
  }

  const id = crypto.randomUUID();
  const resultado = await db.transaction(async (tx) => {
    if (d.deLancamentoId) {
      const apagado = await tx
        .delete(t.lancamento)
        .where(and(eq(t.lancamento.id, d.deLancamentoId), eq(t.lancamento.usuarioId, usuario.id)))
        .returning({ id: t.lancamento.id });
      if (!apagado.length) return false;
    }
    await tx.insert(t.provisao).values({
      id,
      usuarioId: usuario.id,
      nome: d.nome,
      estimado: d.estimado,
      mesInicio: d.mes,
      mesFim: d.repetir ? null : d.mes,
      ...colunasForma,
    });
    return true;
  });
  if (!resultado) return falha("Esse lançamento não existe mais.");
    registrarEvento(usuario.id, "lancamento_criado", "provisao");

  refresh();
  return ok({ id });
}

/** Excluir só deste mês (se repete) ou a provisão inteira. Os gastos ligados a ela continuam, só sem a ligação. */
export async function excluirProvisao(entrada: { id: string; mes: string; escopo: "mes" | "todas" }): Promise<Resultado> {
  const usuario = await exigirUsuario();
  // Dados vindos do navegador: tipo, tamanho e formato antes de qualquer consulta.
  if (!z.object({ id: z.string().min(1).max(64), mes: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/), escopo: z.enum(["mes", "todas"]) }).safeParse(entrada).success) return falha("Pedido inválido.");
  const atual = await provisaoDoUsuario(usuario.id, entrada.id);
  if (!atual) return falha("Essa reserva não existe mais.");
  const repete = atual.mesFim !== atual.mesInicio;
  if (repete && entrada.escopo === "mes") {
    await db
      .insert(t.provisaoExcecao)
      .values({ provisaoId: entrada.id, mes: entrada.mes, removida: true })
      .onConflictDoUpdate({ target: [t.provisaoExcecao.provisaoId, t.provisaoExcecao.mes], set: { removida: true } });
  } else {
    await db.transaction(async (tx) => {
      await tx.update(t.lancamento).set({ provisaoId: null, provisaoMes: null }).where(eq(t.lancamento.provisaoId, entrada.id));
      await tx.update(t.parcela).set({ provisaoId: null, provisaoMes: null }).where(eq(t.parcela.provisaoId, entrada.id));
      await tx.delete(t.provisao).where(and(eq(t.provisao.id, entrada.id), eq(t.provisao.usuarioId, usuario.id)));
    });
  }
  refresh();
  return ok(undefined);
}

/** Encerrar num mês (RM48): a sobra deixa de contar. Encerrar de novo reabre. */
export async function alternarEncerramentoProvisao(entrada: { id: string; mes: string }): Promise<Resultado> {
  const usuario = await exigirUsuario();
  // Dados vindos do navegador: tipo, tamanho e formato antes de qualquer consulta.
  if (!z.object({ id: z.string().min(1).max(64), mes: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/) }).safeParse(entrada).success) return falha("Pedido inválido.");
  if (!(await provisaoDoUsuario(usuario.id, entrada.id))) return falha("Essa reserva não existe mais.");
  const [excecao] = await db
    .select({ encerrada: t.provisaoExcecao.encerrada })
    .from(t.provisaoExcecao)
    .where(and(eq(t.provisaoExcecao.provisaoId, entrada.id), eq(t.provisaoExcecao.mes, entrada.mes)));
  const encerrada = !(excecao?.encerrada ?? false);
  await db
    .insert(t.provisaoExcecao)
    .values({ provisaoId: entrada.id, mes: entrada.mes, encerrada })
    .onConflictDoUpdate({ target: [t.provisaoExcecao.provisaoId, t.provisaoExcecao.mes], set: { encerrada } });
  refresh();
  return ok(undefined);
}

export type ProvisaoParaAbater = { id: string; nome: string; restante: number; estimado: number; categoriaId: string | null; encerrada: boolean };

/**
 * Provisões de um mês e de uma forma de pagamento, para o Lançar sugerir de qual abater (P05, RM31, RM46).
 * Conta corrente (fixa e débito) conta como uma forma só.
 */
export async function provisoesParaAbater(entrada: { mes: string; forma: string }): Promise<ProvisaoParaAbater[]> {
  const usuario = await exigirUsuario();
  const v = z.object({ mes: mesSchema, forma: z.string().min(1) }).safeParse(entrada);
  if (!v.success) return [];
  const dados = await carregarDadosMotor(usuario.id);
  if (!dados || compararMeses(v.data.mes, dados.mesInicio) < 0) return [];
  const projecao = calcularProjecao(dados, { mesAtual: mesDeHoje(), quantidadeMeses: compararMeses(v.data.mes, dados.mesInicio) + 1 });
  const mes = projecao.meses.at(-1)!;
  const naConta = v.data.forma === "fixa" || v.data.forma === "debito";
  return mes.provisoes
    .filter((p) => (naConta ? p.forma?.tipo !== "cartao" : p.forma?.tipo === "cartao" && p.forma.cartaoId === v.data.forma))
    .map((p) => ({
      id: p.provisaoId,
      nome: p.nome,
      restante: Math.max(0, p.estimado - p.abatido),
      estimado: p.estimado,
      categoriaId: p.categoriaId ?? null,
      encerrada: p.encerrada,
    }));
}

/** "Desfazer" do aviso: o gasto (ou todas as parcelas de uma compra) deixa de abater da provisão. */
export async function soltarDaProvisao(entrada: { origem: "lancamento" | "compra"; id: string }): Promise<Resultado> {
  const usuario = await exigirUsuario();
  const v = z.object({ origem: z.enum(["lancamento", "compra"]), id: z.string().min(1) }).safeParse(entrada);
  if (!v.success) return falha("Item inválido.");
  if (v.data.origem === "lancamento") {
    const [l] = await db
      .update(t.lancamento)
      .set({ provisaoId: null, provisaoMes: null })
      .where(and(eq(t.lancamento.id, v.data.id), eq(t.lancamento.usuarioId, usuario.id)))
      .returning({ id: t.lancamento.id });
    if (!l) return falha("Esse gasto não existe mais.");
  } else {
    const [c] = await db
      .select({ id: t.compraParcelada.id })
      .from(t.compraParcelada)
      .where(and(eq(t.compraParcelada.id, v.data.id), eq(t.compraParcelada.usuarioId, usuario.id)));
    if (!c) return falha("Essa compra não existe mais.");
    await db.update(t.parcela).set({ provisaoId: null, provisaoMes: null }).where(eq(t.parcela.compraId, c.id));
  }
  refresh();
  return ok(undefined);
}
