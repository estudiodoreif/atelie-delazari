"use server";

import { and, eq } from "drizzle-orm";
import { refresh } from "next/cache";
import { z } from "zod";
import { mesDeHoje } from "@/painel/dinheiro/lib/formato";
import {
  compararMeses,
  encerrarRecorrente as encerrarNoMotor,
  expandirRecorrente,
  marcarOcorrencia,
  mudarDesteMesEmDiante,
  mudarSoEsteMes,
  type FormaPagamento,
  type Recorrente,
} from "@/painel/dinheiro/motor";
import type { Resultado } from "./acoes";
import { db } from "./db";
import { registrarEvento } from "./eventos";
import { obterConta } from "./leitura";
import * as t from "./schema";
import { carregarMolde, gravarMolde } from "./moldes";
import { exigirUsuario } from "./sessao";

// Recorrentes (M5): contas fixas, assinaturas e receitas que se repetem.
// As regras (RM17 a RM22) vivem no motor; aqui só se carrega, aplica e grava.

const ok = <T,>(dados: T): Resultado<T> => ({ ok: true, dados });
const falha = (erro: string, campos?: Record<string, string>): Resultado<never> => ({ ok: false, erro, campos });

const mesSchema = z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/, "Escolha um mês.");
const valorSchema = z.number().int("Valor inválido.").positive("Informe um valor maior que zero.");

function formaDoTexto(forma: string): FormaPagamento {
  return forma === "fixa" || forma === "debito" ? { tipo: forma } : { tipo: "cartao", cartaoId: forma };
}

async function cartaoValido(usuarioId: string, forma: FormaPagamento) {
  if (forma.tipo !== "cartao") return true;
  const [c] = await db.select({ id: t.cartao.id }).from(t.cartao).where(and(eq(t.cartao.id, forma.cartaoId), eq(t.cartao.usuarioId, usuarioId)));
  return Boolean(c);
}

// ---------- Criar e editar o molde (tela Recorrentes, painel Lançar) ----------

const recorrenteSchema = z
  .object({
    id: z.string().optional(),
    natureza: z.enum(["despesa", "receita"]),
    descricao: z.string().trim().min(1, "Preencha a descrição.").max(120),
    valor: valorSchema,
    /** Despesa: "fixa", "debito" ou o id do cartão */
    forma: z.string().optional(),
    tipoReceita: z.enum(["salario", "outras", "resgate"]).optional(),
    mesInicio: mesSchema,
    mesFim: mesSchema.optional(),
    diaVencimento: z.number().int().min(1).max(31).nullable().optional(),
    categoriaId: z.string().nullable().optional(),
    /** Na edição: a partir de qual mês a mudança vale (RM19). Meses anteriores ficam como estavam. */
    aPartirDe: mesSchema.optional(),
  })
  .refine((d) => d.natureza === "receita" || Boolean(d.forma), { path: ["forma"], message: "Escolha a forma de pagamento." })
  .refine((d) => d.natureza === "despesa" || Boolean(d.tipoReceita), { path: ["tipoReceita"], message: "Escolha o tipo." })
  .refine((d) => !d.mesFim || compararMeses(d.mesFim, d.mesInicio) >= 0, { path: ["mesFim"], message: "O fim vem antes do início." });

export async function salvarRecorrente(entrada: z.input<typeof recorrenteSchema>): Promise<Resultado<{ id: string }>> {
  const usuario = await exigirUsuario();
  const r = recorrenteSchema.safeParse(entrada);
  if (!r.success) {
    const campos: Record<string, string> = {};
    for (const i of r.error.issues) campos[String(i.path[0] ?? "geral")] ??= i.message;
    return falha("Confira os campos destacados.", campos);
  }
  const d = r.data;
  const conta = await obterConta(usuario.id);
  if (!conta) return falha("Configure sua conta primeiro.");
  if (compararMeses(d.mesInicio, conta.mesInicio) < 0) {
    return falha("Confira os campos destacados.", { mesInicio: "Esse mês é anterior ao início do seu uso." });
  }
  const forma = d.natureza === "despesa" ? formaDoTexto(d.forma!) : undefined;
  if (forma && !(await cartaoValido(usuario.id, forma))) return falha("Confira os campos destacados.", { forma: "Cartão não encontrado." });

  if (d.categoriaId) {
    const [c] = await db.select({ id: t.categoria.id }).from(t.categoria).where(and(eq(t.categoria.id, d.categoriaId), eq(t.categoria.usuarioId, usuario.id)));
    if (!c) return falha("Confira os campos destacados.", { categoria: "Categoria não encontrada." });
  }
  const base = { descricao: d.descricao, valor: d.valor, mesInicio: d.mesInicio, mesFim: d.mesFim, categoriaId: d.categoriaId ?? undefined, excecoes: [] };
  const novo: Recorrente =
    d.natureza === "despesa"
      ? { id: d.id ?? crypto.randomUUID(), ...base, natureza: "despesa", forma: forma! }
      : { id: d.id ?? crypto.randomUUID(), ...base, natureza: "receita", tipoReceita: d.tipoReceita! };

  if (!d.id) {
    await db.transaction((tx) => gravarMolde(tx, usuario.id, novo, d.diaVencimento ?? null));
      registrarEvento(usuario.id, d.id ? "lancamento_editado" : "lancamento_criado", "conta_fixa");

    refresh();
    return ok({ id: novo.id });
  }

  const atual = await carregarMolde(usuario.id, d.id);
  if (!atual) return falha("Essa conta fixa não existe mais.");
  if (atual.molde.natureza !== d.natureza) return falha("Não dá para trocar uma despesa por receita. Crie outra.");

  const aPartirDe = d.aPartirDe ?? mesDeHoje();
  const mudouValorOuForma =
    atual.molde.valor !== d.valor ||
    atual.molde.descricao !== d.descricao ||
    (atual.molde.natureza === "despesa" && forma && JSON.stringify(atual.molde.forma) !== JSON.stringify(forma));

  await db.transaction(async (tx) => {
    const comCategoria = d.categoriaId !== undefined ? { categoriaId: d.categoriaId ?? undefined } : {};
    let moldes: Recorrente[] = [{ ...atual.molde, ...comCategoria, mesFim: d.mesFim }];
    if (mudouValorOuForma) {
      // RM19: divide o molde no mês escolhido; antes dele, nada muda (RM20 protege os pagos).
      moldes = mudarDesteMesEmDiante({ ...atual.molde, ...comCategoria, mesFim: d.mesFim }, aPartirDe, { valor: d.valor, descricao: d.descricao, forma }, crypto.randomUUID());
    }
    // Mudar o início só vale quando a mudança é desde o começo.
    if (moldes.length === 1) moldes[0] = { ...moldes[0], mesInicio: d.mesInicio };
    for (const m of moldes) await gravarMolde(tx, usuario.id, m, d.diaVencimento ?? atual.diaVencimento);
  });
    registrarEvento(usuario.id, d.id ? "lancamento_editado" : "lancamento_criado", "conta_fixa");

  refresh();
  return ok({ id: d.id });
}

// ---------- Uma ocorrência (P03) ----------

const ocorrenciaSchema = z.object({ recorrenteId: z.string().min(1), mes: mesSchema });

/** Muda o valor "só este mês" (RM18) ou "deste mês em diante" (RM19). */
export async function alterarOcorrencia(entrada: { recorrenteId: string; mes: string; valor: number; escopo: "mes" | "adiante" }): Promise<Resultado> {
  const usuario = await exigirUsuario();
  const v = ocorrenciaSchema.extend({ valor: valorSchema, escopo: z.enum(["mes", "adiante"]) }).safeParse(entrada);
  if (!v.success) return falha("Confira os campos destacados.", { valor: v.error.issues[0]?.message ?? "Valor inválido." });
  const { recorrenteId, mes, valor, escopo } = v.data;
  const atual = await carregarMolde(usuario.id, recorrenteId);
  if (!atual) return falha("Essa conta fixa não existe mais.");

  await db.transaction(async (tx) => {
    const moldes =
      escopo === "mes"
        ? [mudarSoEsteMes(atual.molde, mes, valor)]
        : mudarDesteMesEmDiante(atual.molde, mes, { valor }, crypto.randomUUID());
    for (const m of moldes) await gravarMolde(tx, usuario.id, m, atual.diaVencimento);
  });
    registrarEvento(usuario.id, "lancamento_editado", "ocorrencia");

  refresh();
  return ok(undefined);
}

/** Marca uma ocorrência como paga/recebida (congelando o valor, RM20) ou volta para prevista. */
export async function alternarOcorrencia(entrada: { recorrenteId: string; mes: string }): Promise<Resultado> {
  const usuario = await exigirUsuario();
  const v = ocorrenciaSchema.safeParse(entrada);
  if (!v.success) return falha("Ocorrência inválida.");
  const { recorrenteId, mes } = v.data;
  const atual = await carregarMolde(usuario.id, recorrenteId);
  if (!atual) return falha("Essa conta fixa não existe mais.");
  const [ocorrencia] = expandirRecorrente(atual.molde, [mes]);
  if (!ocorrencia) return falha("Essa conta fixa não tem valor neste mês.");

  let molde: Recorrente;
  if (ocorrencia.situacao === "prevista") {
    molde = marcarOcorrencia(atual.molde, mes, atual.molde.natureza === "receita" ? "recebida" : "paga");
  } else {
    molde = {
      ...atual.molde,
      excecoes: atual.molde.excecoes.map((e) => (e.mes === mes ? { ...e, situacao: undefined } : e)),
    };
  }
  await db.transaction((tx) => gravarMolde(tx, usuario.id, molde, atual.diaVencimento));
  if (ocorrencia.situacao === "prevista") registrarEvento(usuario.id, "marcado_pago", "conta_fixa");
  refresh();
  return ok(undefined);
}

/** Tira a ocorrência de um mês só (ex.: um mês sem academia). */
export async function removerOcorrencia(entrada: { recorrenteId: string; mes: string }): Promise<Resultado> {
  const usuario = await exigirUsuario();
  const v = ocorrenciaSchema.safeParse(entrada);
  if (!v.success) return falha("Ocorrência inválida.");
  const atual = await carregarMolde(usuario.id, v.data.recorrenteId);
  if (!atual) return falha("Essa conta fixa não existe mais.");
  const outras = atual.molde.excecoes.filter((e) => e.mes !== v.data.mes);
  const molde = { ...atual.molde, excecoes: [...outras, { mes: v.data.mes, removida: true }] };
  await db.transaction((tx) => gravarMolde(tx, usuario.id, molde, atual.diaVencimento));
  refresh();
  return ok(undefined);
}

// ---------- Encerrar e excluir ----------

/** Encerra a partir de `mes` (RM21): as previstas somem dali em diante, as pagas continuam. */
export async function encerrarRecorrente(entrada: { id: string; mes: string }): Promise<Resultado> {
  const usuario = await exigirUsuario();
  const v = z.object({ id: z.string().min(1), mes: mesSchema }).safeParse(entrada);
  if (!v.success) return falha("Escolha o mês.");
  const atual = await carregarMolde(usuario.id, v.data.id);
  if (!atual) return falha("Essa conta fixa não existe mais.");
  if (compararMeses(v.data.mes, atual.molde.mesInicio) <= 0) {
    return falha("Para encerrar no primeiro mês, exclua a conta fixa.");
  }
  await db.transaction((tx) => gravarMolde(tx, usuario.id, encerrarNoMotor(atual.molde, v.data.mes), atual.diaVencimento));
  refresh();
  return ok(undefined);
}

/**
 * "Excluir conta fixa" a partir do mês aberto (P03): os meses anteriores continuam.
 * No primeiro mês da conta, isso é o mesmo que excluir tudo.
 */
export async function excluirDaquiEmDiante(entrada: { recorrenteId: string; mes: string }): Promise<Resultado> {
  const usuario = await exigirUsuario();
  const v = ocorrenciaSchema.safeParse(entrada);
  if (!v.success) return falha("Ocorrência inválida.");
  const atual = await carregarMolde(usuario.id, v.data.recorrenteId);
  if (!atual) return falha("Essa conta fixa não existe mais.");
  if (compararMeses(v.data.mes, atual.molde.mesInicio) <= 0) {
    await db.delete(t.recorrente).where(and(eq(t.recorrente.id, v.data.recorrenteId), eq(t.recorrente.usuarioId, usuario.id)));
  } else {
    await db.transaction((tx) => gravarMolde(tx, usuario.id, encerrarNoMotor(atual.molde, v.data.mes), atual.diaVencimento));
  }
  refresh();
  return ok(undefined);
}

/** Exclui o molde e todas as ocorrências, inclusive as já pagas (P11 pede confirmação na tela). */
export async function excluirRecorrente(entrada: { id: string }): Promise<Resultado> {
  const usuario = await exigirUsuario();
  // Dados vindos do navegador: tipo, tamanho e formato antes de qualquer consulta.
  if (!z.object({ id: z.string().min(1).max(64) }).safeParse(entrada).success) return falha("Pedido inválido.");
  const [apagado] = await db
    .delete(t.recorrente)
    .where(and(eq(t.recorrente.id, entrada.id), eq(t.recorrente.usuarioId, usuario.id)))
    .returning({ id: t.recorrente.id });
  if (!apagado) return falha("Essa conta fixa não existe mais.");
  refresh();
  return ok(undefined);
}


/** Devolve ao mês uma ocorrência que tinha sido tirada ("Tirar só deste mês"). */
export async function restaurarOcorrencia(entrada: { recorrenteId: string; mes: string }): Promise<Resultado> {
  const usuario = await exigirUsuario();
  const v = ocorrenciaSchema.safeParse(entrada);
  if (!v.success) return falha("Ocorrência inválida.");
  const atual = await carregarMolde(usuario.id, v.data.recorrenteId);
  if (!atual) return falha("Essa conta fixa não existe mais.");
  const molde = { ...atual.molde, excecoes: atual.molde.excecoes.filter((e) => !(e.mes === v.data.mes && e.removida)) };
  await db.transaction((tx) => gravarMolde(tx, usuario.id, molde, atual.diaVencimento));
  refresh();
  return ok(undefined);
}
