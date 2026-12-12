"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { dataDeHoje, mesDeHoje } from "@/painel/dinheiro/lib/formato";
import { calcularProjecao, compararMeses } from "@/painel/dinheiro/motor";
import type { Resultado } from "./acoes";
import { db } from "./db";
import { registrarEvento } from "./eventos";
import { carregarDadosMotor } from "./leitura";
import * as t from "./schema";
import { exigirUsuario } from "./sessao";

// Conferência com o banco (M11): o saldo do banco contra o saldo realizado do mês (RM42, RM37).

const centavos = z.number().int().refine(Number.isSafeInteger, "Valor alto demais.");

/** Registra a conferência e devolve a diferença (banco − esperado). O esperado é calculado aqui, nunca vem da tela. */
export async function registrarConferencia(entrada: { saldoBanco: number; data: string }): Promise<Resultado<{ mes: string; esperado: number; diferenca: number }>> {
  const usuario = await exigirUsuario();
  const v = z.object({ saldoBanco: centavos, data: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Escolha a data.") }).safeParse(entrada);
  if (!v.success) return { ok: false, erro: "Confira os campos destacados.", campos: { [String(v.error.issues[0]?.path[0] ?? "geral")]: v.error.issues[0]?.message ?? "Inválido." } };
  const { saldoBanco, data } = v.data;
  if (data > dataDeHoje()) return { ok: false, erro: "Confira os campos destacados.", campos: { data: "A data não pode ser no futuro." } };
  const mes = data.slice(0, 7);
  const dados = await carregarDadosMotor(usuario.id);
  if (!dados) return { ok: false, erro: "Configure sua conta primeiro." };
  if (compararMeses(mes, dados.mesInicio) < 0) return { ok: false, erro: "Confira os campos destacados.", campos: { data: "Essa data é anterior ao início do seu uso." } };

  const projecao = calcularProjecao(dados, { mesAtual: mesDeHoje(), quantidadeMeses: compararMeses(mes, dados.mesInicio) + 1 });
  const esperado = projecao.meses.at(-1)!.saldoRealizado;
  await db.insert(t.conferencia).values({ usuarioId: usuario.id, mes, saldoBanco, saldoEsperado: esperado, data });
    registrarEvento(usuario.id, "conferencia_feita");

  refresh();
  return { ok: true, dados: { mes, esperado, diferenca: saldoBanco - esperado } };
}

/** P10: ajuste com motivo obrigatório, para fechar uma diferença (RM36). */
export async function criarAjuste(entrada: { mes: string; valor: number; motivo: string }): Promise<Resultado> {
  const usuario = await exigirUsuario();
  const v = z
    .object({
      mes: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/),
      valor: centavos.refine((x) => x !== 0, "O ajuste não pode ser zero."),
      motivo: z.string().trim().min(3, "Explique o motivo do ajuste.").max(200),
    })
    .safeParse(entrada);
  if (!v.success) return { ok: false, erro: "Confira os campos destacados.", campos: { [String(v.error.issues[0]?.path[0] ?? "geral")]: v.error.issues[0]?.message ?? "Inválido." } };
  await db.insert(t.ajuste).values({ usuarioId: usuario.id, ...v.data });
  refresh();
  return { ok: true, dados: undefined };
}
