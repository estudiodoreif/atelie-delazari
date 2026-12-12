"use server";

import config from "@payload-config";
import { getPayload } from "payload";
import { sinalMudouNasFinancas } from "@/painel/financas-do-atelie";
import { and, eq, inArray } from "drizzle-orm";
import { refresh } from "next/cache";
import { z } from "zod";
import { mesDeHoje } from "@/painel/dinheiro/lib/formato";
import { compararMeses, mesNoIntervalo, somarMeses } from "@/painel/dinheiro/motor";
import { db } from "./db";
import { registrarEvento } from "./eventos";
import { garantirCategoriasPadrao } from "./categorias-padrao";
import { carregarDadosMotor, obterConta } from "./leitura";
import * as t from "./schema";
import { mesesComFaturaPaga } from "./faturas";
import { exigirUsuario } from "./sessao";

// Server Actions do app. Toda ação começa por exigirUsuario() e só toca em linhas
// do próprio usuário (stack, regra 7). Erros voltam como texto para a tela (E06, E09).

export type Resultado<T = undefined> =
  | { ok: true; dados: T }
  | { ok: false; erro: string; campos?: Record<string, string> };

const ok = <T,>(dados: T): Resultado<T> => ({ ok: true, dados });
const falha = (erro: string, campos?: Record<string, string>): Resultado<never> => ({ ok: false, erro, campos });

const mesSchema = z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/, "Escolha um mês.");
const centavosSchema = z.number().int("Valor inválido.").refine(Number.isSafeInteger, "Valor alto demais.");
const textoSchema = (campo: string, max = 120) =>
  z.string().trim().min(1, `Preencha ${campo}.`).max(max, `Use até ${max} caracteres.`);

function errosDosCampos(erro: z.ZodError): Record<string, string> {
  const campos: Record<string, string> = {};
  for (const issue of erro.issues) {
    const chave = String(issue.path[0] ?? "geral");
    campos[chave] ??= issue.message;
  }
  return campos;
}

function validar<S extends z.ZodType>(schema: S, entrada: unknown): { dados: z.infer<S> } | { erro: Resultado<never> } {
  const r = schema.safeParse(entrada);
  if (r.success) return { dados: r.data };
  return { erro: falha("Confira os campos destacados.", errosDosCampos(r.error)) };
}

async function exigirConta(usuarioId: string) {
  const conta = await obterConta(usuarioId);
  if (!conta) throw new Error("Conta corrente não configurada.");
  return conta;
}

function antesDoInicio(mes: string, mesInicio: string) {
  return compararMeses(mes, mesInicio) < 0;
}

// ---------- Conta (M1) ----------

const contaSchema = z.object({
  nome: textoSchema("o nome da conta", 40),
  saldoInicial: centavosSchema,
  mesInicio: mesSchema,
});

/** Primeiro uso, passo 1 (T11.1): saldo de hoje e mês de início (RM44). */
export async function configurarConta(entrada: z.input<typeof contaSchema>): Promise<Resultado> {
  const usuario = await exigirUsuario();
  const v = validar(contaSchema, entrada);
  if ("erro" in v) return v.erro;
  await db
    .insert(t.conta)
    .values({ usuarioId: usuario.id, ...v.dados })
    .onConflictDoUpdate({ target: t.conta.usuarioId, set: v.dados });
  await garantirCategoriasPadrao(usuario.id);
  refresh();
  return ok(undefined);
}

const edicaoContaSchema = z.object({
  nome: textoSchema("o nome da conta", 40),
  saldoInicial: centavosSchema,
});

/**
 * T43 e P13: editar a conta corrente. O nome muda livre; o saldo inicial muda todos os saldos (a tela confirma
 * antes, com o valor antigo e o novo). O mês de início não muda por aqui: mexeria no motor (RM44 e RM45).
 */
export async function atualizarConta(entrada: z.input<typeof edicaoContaSchema>): Promise<Resultado> {
  const usuario = await exigirUsuario();
  const v = validar(edicaoContaSchema, entrada);
  if ("erro" in v) return v.erro;
  await exigirConta(usuario.id);
  await db.update(t.conta).set(v.dados).where(eq(t.conta.usuarioId, usuario.id));
  refresh();
  return ok(undefined);
}

// ---------- Cartões (M4, P16) ----------

export async function criarCartao(entrada: {
  nome: string;
}): Promise<Resultado<{ id: string; nome: string; diaFechamento: number | null; diaVencimento: number | null }>> {
  const usuario = await exigirUsuario();
  const v = validar(z.object({ nome: textoSchema("o nome do cartão", 40) }), entrada);
  if ("erro" in v) return v.erro;
  const [novo] = await db
    .insert(t.cartao)
    .values({ usuarioId: usuario.id, nome: v.dados.nome })
    .returning({ id: t.cartao.id, nome: t.cartao.nome, diaFechamento: t.cartao.diaFechamento, diaVencimento: t.cartao.diaVencimento });
  refresh();
  return ok(novo);
}

async function pertence(tabela: typeof t.cartao | typeof t.provisao | typeof t.categoria, id: string, usuarioId: string) {
  const [linha] = await db
    .select({ id: tabela.id })
    .from(tabela)
    .where(and(eq(tabela.id, id), eq(tabela.usuarioId, usuarioId)));
  return Boolean(linha);
}

const cartaoDoUsuario = (usuarioId: string, cartaoId: string) => pertence(t.cartao, cartaoId, usuarioId);

// ---------- Despesas (M3) ----------

const despesaSchema = z.object({
  id: z.string().optional(),
  descricao: textoSchema("a descrição"),
  valor: centavosSchema.refine((v) => v !== 0, "O valor não pode ser zero."),
  /** "fixa", "debito" ou o id de um cartão */
  forma: z.string().min(1, "Escolha a forma de pagamento."),
  mes: mesSchema,
  situacao: z.enum(["prevista", "paga"]),
  estorno: z.boolean().default(false),
  observacao: z.string().trim().max(500).optional(),
  /** Data da compra (AAAA-MM-DD), opcional (9.10). */
  data: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  /** Provisão de onde este gasto abate (P05, RM31). */
  provisaoId: z.string().nullable().optional(),
  categoriaId: z.string().nullable().optional(),
  /** De onde veio o lançamento, só para o registro de uso (item 1.2). */
  origem: z.enum(["simulacao", "frase"]).optional(),
});

export async function salvarDespesa(entrada: z.input<typeof despesaSchema>): Promise<Resultado<{ id: string }>> {
  const usuario = await exigirUsuario();
  const v = validar(despesaSchema, entrada);
  if ("erro" in v) return v.erro;
  const d = v.dados;
  const conta = await exigirConta(usuario.id);
  if (antesDoInicio(d.mes, conta.mesInicio)) {
    return falha("Confira os campos destacados.", { mes: "Esse mês é anterior ao início do seu uso." });
  }

  const ehCartao = d.forma !== "fixa" && d.forma !== "debito";
  if (ehCartao && !(await cartaoDoUsuario(usuario.id, d.forma))) {
    return falha("Confira os campos destacados.", { forma: "Cartão não encontrado." });
  }
  if (d.categoriaId && !(await pertence(t.categoria, d.categoriaId, usuario.id))) {
    return falha("Confira os campos destacados.", { categoria: "Categoria não encontrada." });
  }
  let provisaoMes: string | null = null;
  if (d.provisaoId) {
    const [p] = await db
      .select({ id: t.provisao.id })
      .from(t.provisao)
      .where(and(eq(t.provisao.id, d.provisaoId), eq(t.provisao.usuarioId, usuario.id)));
    if (!p) return falha("Confira os campos destacados.", { provisao: "Reserva não encontrada." });
    // No cartão e na conta, a provisão sugerida é a do mesmo mês do gasto (RM47).
    provisaoMes = d.mes;
  }
  // No cartão, a situação é da fatura: numa fatura já paga o gasto entra pago; nas outras, previsto.
  const situacao = ehCartao
    ? (await mesesComFaturaPaga(usuario.id, d.forma, [d.mes], d.id)).has(d.mes)
      ? ("paga" as const)
      : ("prevista" as const)
    : d.situacao;
  // Estorno é sempre negativo (RM13).
  const valor = d.estorno ? -Math.abs(d.valor) : d.valor;
  const linha = {
    descricao: d.descricao,
    valor,
    mes: d.mes,
    forma: ehCartao ? ("cartao" as const) : (d.forma as "fixa" | "debito"),
    cartaoId: ehCartao ? d.forma : null,
    situacao,
    estorno: d.estorno || valor < 0,
    observacao: d.observacao || null,
    data: d.data ?? null,
    provisaoId: d.provisaoId ?? null,
    provisaoMes,
    ...(d.categoriaId !== undefined ? { categoriaId: d.categoriaId } : {}),
  };

  if (d.id) {
    const [atualizado] = await db
      .update(t.lancamento)
      .set(linha)
      .where(and(eq(t.lancamento.id, d.id), eq(t.lancamento.usuarioId, usuario.id)))
      .returning({ id: t.lancamento.id });
    if (!atualizado) return falha("Esse lançamento não existe mais.");
      registrarEvento(usuario.id, d.id ? "lancamento_editado" : "lancamento_criado", "despesa");
  if (!d.id && d.origem === "simulacao") registrarEvento(usuario.id, "simulacao_efetivada");

    refresh();
    return ok(atualizado);
  }
  const [novo] = await db
    .insert(t.lancamento)
    .values({ ...linha, usuarioId: usuario.id })
    .returning({ id: t.lancamento.id });
    registrarEvento(usuario.id, d.id ? "lancamento_editado" : "lancamento_criado", "despesa");
  if (!d.id && d.origem === "simulacao") registrarEvento(usuario.id, "simulacao_efetivada");

  refresh();
  return ok(novo);
}

// ---------- Receitas (M7) ----------

const receitaSchema = z.object({
  id: z.string().optional(),
  /** "pj" grava em recebimento_pj, que soma na receita PJ do mês (RM15). */
  tipo: z.enum(["salario", "outras", "resgate", "pj"]),
  descricao: z.string().trim().max(120).optional(),
  valor: centavosSchema.refine((v) => v > 0, "Informe um valor maior que zero."),
  mes: mesSchema,
  situacao: z.enum(["prevista", "recebida"]),
});

export async function salvarReceita(entrada: z.input<typeof receitaSchema>): Promise<Resultado<{ id: string }>> {
  const usuario = await exigirUsuario();
  const v = validar(receitaSchema, entrada);
  if ("erro" in v) return v.erro;
  const d = v.dados;
  const detalhe = d.tipo === "pj" ? ("pj" as const) : ("receita" as const);
  const conta = await exigirConta(usuario.id);
  if (antesDoInicio(d.mes, conta.mesInicio)) {
    return falha("Confira os campos destacados.", { mes: "Esse mês é anterior ao início do seu uso." });
  }
  if (d.tipo === "pj" && !d.descricao) {
    return falha("Confira os campos destacados.", { descricao: "Informe o cliente ou a descrição." });
  }

  if (d.tipo === "pj") {
    const linha = { descricao: d.descricao!, valor: d.valor, mes: d.mes, situacao: d.situacao };
    if (d.id) {
      const [r] = await db
        .update(t.recebimentoPJ)
        .set(linha)
        .where(and(eq(t.recebimentoPJ.id, d.id), eq(t.recebimentoPJ.usuarioId, usuario.id)))
        .returning({ id: t.recebimentoPJ.id });
      if (!r) return falha("Esse recebimento não existe mais.");
        registrarEvento(usuario.id, d.id ? "lancamento_editado" : "lancamento_criado", detalhe);

      refresh();
      return ok(r);
    }
    const [r] = await db.insert(t.recebimentoPJ).values({ ...linha, usuarioId: usuario.id }).returning({ id: t.recebimentoPJ.id });
      registrarEvento(usuario.id, d.id ? "lancamento_editado" : "lancamento_criado", detalhe);

    refresh();
    return ok(r);
  }

  const linha = { tipo: d.tipo, descricao: d.descricao || null, valor: d.valor, mes: d.mes, situacao: d.situacao };
  if (d.id) {
    const [r] = await db
      .update(t.receita)
      .set(linha)
      .where(and(eq(t.receita.id, d.id), eq(t.receita.usuarioId, usuario.id)))
      .returning({ id: t.receita.id });
    if (!r) return falha("Essa receita não existe mais.");
      registrarEvento(usuario.id, d.id ? "lancamento_editado" : "lancamento_criado", detalhe);

    refresh();
    return ok(r);
  }
  const [r] = await db.insert(t.receita).values({ ...linha, usuarioId: usuario.id }).returning({ id: t.receita.id });
    registrarEvento(usuario.id, d.id ? "lancamento_editado" : "lancamento_criado", detalhe);

  refresh();
  return ok(r);
}

// ---------- Situação e exclusão (M3, E08) ----------

const origemSchema = z.enum(["lancamento", "receita", "recebimentoPJ"]);
type Origem = z.infer<typeof origemSchema>;

/** Marca como pago/recebido, ou volta para previsto, com um toque. */
export async function alternarSituacao(entrada: { origem: Origem; id: string }): Promise<Resultado> {
  const usuario = await exigirUsuario();
  const v = validar(z.object({ origem: origemSchema, id: z.string().min(1) }), entrada);
  if ("erro" in v) return v.erro;
  const { origem, id } = v.dados;
  let pagoAgora = false;

  if (origem === "lancamento") {
    const [l] = await db
      .select({ situacao: t.lancamento.situacao })
      .from(t.lancamento)
      .where(and(eq(t.lancamento.id, id), eq(t.lancamento.usuarioId, usuario.id)));
    if (!l) return falha("Esse lançamento não existe mais.");
    pagoAgora = l.situacao !== "paga";
    await db
      .update(t.lancamento)
      .set({ situacao: l.situacao === "paga" ? "prevista" : "paga" })
      .where(and(eq(t.lancamento.id, id), eq(t.lancamento.usuarioId, usuario.id)));
  } else {
    const tabela = origem === "receita" ? t.receita : t.recebimentoPJ;
    const [r] = await db
      .select({ situacao: tabela.situacao })
      .from(tabela)
      .where(and(eq(tabela.id, id), eq(tabela.usuarioId, usuario.id)));
    if (!r) return falha("Esse item não existe mais.");
    pagoAgora = r.situacao !== "recebida";
    await db
      .update(tabela)
      .set({ situacao: r.situacao === "recebida" ? "prevista" : "recebida" })
      .where(and(eq(tabela.id, id), eq(tabela.usuarioId, usuario.id)));
    // O sinal de um pedido recebido (ou desmarcado) aqui volta para a ficha do pedido.
    if (origem === "recebimentoPJ") await sinalMudouNasFinancas(await getPayload({ config }), id).catch((e) => console.error(e));
  }
    if (pagoAgora) registrarEvento(usuario.id, "marcado_pago", origem === "lancamento" ? "despesa" : origem === "receita" ? "receita" : "pj");

  refresh();
  return ok(undefined);
}

const idSchema = z.string().min(1).max(64);
const dataHoraSchema = z.coerce.date();
const copiaSchema = z.discriminatedUnion("origem", [
  z.object({
    origem: z.literal("lancamento"),
    linha: z.object({
      id: idSchema,
      usuarioId: idSchema,
      descricao: z.string().min(1).max(120),
      valor: centavosSchema,
      mes: mesSchema,
      forma: z.enum(["fixa", "debito", "cartao"]),
      cartaoId: idSchema.nullable(),
      situacao: z.enum(["prevista", "paga"]),
      estorno: z.boolean(),
      categoriaId: idSchema.nullable(),
      provisaoId: idSchema.nullable(),
      provisaoMes: mesSchema.nullable(),
      jaNoSaldoInicial: z.boolean(),
      data: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable(),
      observacao: z.string().max(500).nullable(),
      ordem: z.number().int().nullable(),
      criadoEm: dataHoraSchema,
      atualizadoEm: dataHoraSchema,
    }),
  }),
  z.object({
    origem: z.literal("receita"),
    linha: z.object({
      id: idSchema,
      usuarioId: idSchema,
      tipo: z.enum(["salario", "outras", "resgate"]),
      descricao: z.string().max(120).nullable(),
      valor: centavosSchema,
      mes: mesSchema,
      situacao: z.enum(["prevista", "recebida"]),
      criadoEm: dataHoraSchema,
      atualizadoEm: dataHoraSchema,
    }),
  }),
  z.object({
    origem: z.literal("recebimentoPJ"),
    linha: z.object({
      id: idSchema,
      usuarioId: idSchema,
      descricao: z.string().min(1).max(120),
      valor: centavosSchema,
      mes: mesSchema,
      situacao: z.enum(["prevista", "recebida"]),
      criadoEm: dataHoraSchema,
    }),
  }),
]);

type Copia =
  | { origem: "lancamento"; linha: typeof t.lancamento.$inferSelect }
  | { origem: "receita"; linha: typeof t.receita.$inferSelect }
  | { origem: "recebimentoPJ"; linha: typeof t.recebimentoPJ.$inferSelect };

/** Exclui e devolve uma cópia, para o "Desfazer" (E08). Lançamento simples não pede confirmação (P11). */
export async function excluirItem(entrada: { origem: Origem; id: string }): Promise<Resultado<Copia>> {
  const usuario = await exigirUsuario();
  const v = validar(z.object({ origem: origemSchema, id: z.string().min(1) }), entrada);
  if ("erro" in v) return v.erro;
  const { origem, id } = v.dados;

  let copia: Copia | undefined;
  if (origem === "lancamento") {
    const [linha] = await db
      .delete(t.lancamento)
      .where(and(eq(t.lancamento.id, id), eq(t.lancamento.usuarioId, usuario.id)))
      .returning();
    if (linha) copia = { origem, linha };
  } else if (origem === "receita") {
    const [linha] = await db
      .delete(t.receita)
      .where(and(eq(t.receita.id, id), eq(t.receita.usuarioId, usuario.id)))
      .returning();
    if (linha) copia = { origem, linha };
  } else {
    const [linha] = await db
      .delete(t.recebimentoPJ)
      .where(and(eq(t.recebimentoPJ.id, id), eq(t.recebimentoPJ.usuarioId, usuario.id)))
      .returning();
    if (linha) copia = { origem, linha };
  }
  if (!copia) return falha("Esse item não existe mais.");
  refresh();
  return ok(copia);
}

/** Desfaz uma exclusão. Recria a linha só se ela for do usuário logado. */
export async function desfazerExclusao(entrada: Copia): Promise<Resultado> {
  const usuario = await exigirUsuario();
  // A cópia volta do navegador: nada nela é confiável. O esquema confere tipo, tamanho e formato de cada
  // campo e descarta o que não for da tabela; as ligações (cartão, provisão, categoria) são conferidas abaixo.
  const v = copiaSchema.safeParse(entrada);
  if (!v.success) return falha("Não foi possível desfazer.");
  const copia = v.data;
  if (copia.linha.usuarioId !== usuario.id) return falha("Não foi possível desfazer.");
  const linha = copia.linha;
  if (copia.origem === "lancamento") {
    const l = copia.linha;
    if (l.cartaoId && !(await cartaoDoUsuario(usuario.id, l.cartaoId))) {
      return falha("O cartão desse lançamento não existe mais.");
    }
    if (l.provisaoId && !(await pertence(t.provisao, l.provisaoId, usuario.id))) {
      return falha("Não foi possível desfazer.");
    }
    if (l.categoriaId && !(await pertence(t.categoria, l.categoriaId, usuario.id))) {
      return falha("Não foi possível desfazer.");
    }
    await db.insert(t.lancamento).values(linha as typeof t.lancamento.$inferInsert).onConflictDoNothing();
  } else if (copia.origem === "receita") {
    await db.insert(t.receita).values(linha as typeof t.receita.$inferInsert).onConflictDoNothing();
  } else {
    await db.insert(t.recebimentoPJ).values(linha as typeof t.recebimentoPJ.$inferInsert).onConflictDoNothing();
  }
  refresh();
  return ok(undefined);
}

// ---------- Ordem das compras (reorganizar) ----------

/**
 * Grava a ordem escolhida para as compras de um bloco: lançamentos avulsos e parcelas, misturados.
 * Parcela vem como "idDaCompra#número". Só mexe em linhas do usuário.
 */
export async function reordenarLancamentos(entrada: { ids: string[] }): Promise<Resultado> {
  const usuario = await exigirUsuario();
  const v = validar(z.object({ ids: z.array(z.string().min(1)).min(1).max(500) }), entrada);
  if ("erro" in v) return v.erro;
  const compras = [...new Set(v.dados.ids.filter((id) => id.includes("#")).map((id) => id.split("#")[0]))];
  const minhas = compras.length
    ? new Set(
        (
          await db
            .select({ id: t.compraParcelada.id })
            .from(t.compraParcelada)
            .where(and(inArray(t.compraParcelada.id, compras), eq(t.compraParcelada.usuarioId, usuario.id)))
        ).map((c) => c.id),
      )
    : new Set<string>();

  await db.transaction(async (tx) => {
    for (const [i, id] of v.dados.ids.entries()) {
      if (id.includes("#")) {
        const [compraId, numero] = id.split("#");
        if (!minhas.has(compraId) || !Number.isInteger(Number(numero))) continue;
        await tx
          .update(t.parcela)
          .set({ ordem: i + 1 })
          .where(and(eq(t.parcela.compraId, compraId), eq(t.parcela.numero, Number(numero))));
      } else {
        await tx
          .update(t.lancamento)
          .set({ ordem: i + 1 })
          .where(and(eq(t.lancamento.id, id), eq(t.lancamento.usuarioId, usuario.id)));
      }
    }
  });
  refresh();
  return ok(undefined);
}

// ---------- Levar para outro mês (arrastar na Projeção; com Alt, duplica) ----------

/** "AAAA-MM-DD" levada `meses` meses para a frente ou para trás; o dia 31 vira o último dia de um mês mais curto. */
function deslocarData(data: string, meses: number): string {
  const novoMes = somarMeses(data.slice(0, 7), meses);
  const [ano, mes] = novoMes.split("-").map(Number);
  const ultimoDia = new Date(Date.UTC(ano, mes, 0)).getUTCDate();
  return `${novoMes}-${String(Math.min(Number(data.slice(8, 10)), ultimoDia)).padStart(2, "0")}`;
}

const levarSchema = z.object({ id: idSchema, mes: mesSchema, copiar: z.boolean() });

/**
 * Leva um lançamento avulso para outro mês, ou faz uma cópia dele lá (Alt ao arrastar na Projeção, ou "Duplicar" no
 * painel). Descrição, valor, forma, categoria e observação vão iguais; a data da compra anda os mesmos meses. No
 * cartão, a situação é a da fatura do mês novo. Fora dele, a cópia segue a regra de um gasto novo (pago até o mês
 * atual, previsto depois), e o original movido para um mês futuro volta a previsto. A ligação com provisão passa para
 * a mesma provisão no mês novo, se ela existir lá. Devolve o id (o novo, na cópia) e a linha de antes, para desfazer.
 */
export async function levarParaOutroMes(entrada: z.input<typeof levarSchema>): Promise<Resultado<{ id: string; antes: Copia }>> {
  const usuario = await exigirUsuario();
  const v = validar(levarSchema, entrada);
  if ("erro" in v) return v.erro;
  const { id, mes, copiar } = v.dados;
  const conta = await exigirConta(usuario.id);
  if (antesDoInicio(mes, conta.mesInicio)) return falha("Esse mês é anterior ao início do seu uso.");
  const [l] = await db
    .select()
    .from(t.lancamento)
    .where(and(eq(t.lancamento.id, id), eq(t.lancamento.usuarioId, usuario.id)));
  if (!l) return falha("Esse lançamento não existe mais.");
  const antes: Copia = { origem: "lancamento", linha: l };
  if (!copiar && l.mes === mes) return ok({ id: l.id, antes });
  if (!copiar && l.jaNoSaldoInicial) return falha("Esse gasto já estava no saldo inicial: ele fica no primeiro mês.");

  const deslocamento = compararMeses(mes, l.mes);
  let provisao: { provisaoId: string; provisaoMes: string } | null = null;
  if (l.provisaoId && l.provisaoMes) {
    const mesDaProvisao = somarMeses(l.provisaoMes, deslocamento);
    const molde = (await carregarDadosMotor(usuario.id))?.provisoes.find((p) => p.id === l.provisaoId);
    const existe = molde && mesNoIntervalo(mesDaProvisao, molde.mesInicio, molde.mesFim) && !molde.excecoes.some((e) => e.mes === mesDaProvisao && e.removida);
    if (existe) provisao = { provisaoId: molde.id, provisaoMes: mesDaProvisao };
  }
  const futuro = compararMeses(mes, mesDeHoje()) > 0;
  const situacao = l.cartaoId
    ? (await mesesComFaturaPaga(usuario.id, l.cartaoId, [mes], copiar ? undefined : l.id)).has(mes)
      ? ("paga" as const)
      : ("prevista" as const)
    : futuro
      ? ("prevista" as const)
      : copiar
        ? ("paga" as const)
        : l.situacao;
  const mudanca = {
    mes,
    situacao,
    data: l.data ? deslocarData(l.data, deslocamento) : null,
    provisaoId: provisao?.provisaoId ?? null,
    provisaoMes: provisao?.provisaoMes ?? null,
    // Vai para o fim do bloco do mês novo.
    ordem: null,
  };

  if (copiar) {
    const [nova] = await db
      .insert(t.lancamento)
      .values({
        usuarioId: usuario.id,
        descricao: l.descricao,
        valor: l.valor,
        forma: l.forma,
        cartaoId: l.cartaoId,
        estorno: l.estorno,
        categoriaId: l.categoriaId,
        observacao: l.observacao,
        ...mudanca,
      })
      .returning({ id: t.lancamento.id });
    registrarEvento(usuario.id, "lancamento_criado", "despesa");
    refresh();
    return ok({ id: nova.id, antes });
  }
  await db
    .update(t.lancamento)
    .set(mudanca)
    .where(and(eq(t.lancamento.id, l.id), eq(t.lancamento.usuarioId, usuario.id)));
  registrarEvento(usuario.id, "lancamento_editado", "despesa");
  refresh();
  return ok({ id: l.id, antes });
}

/** Desfaz uma mudança de mês: o lançamento volta ao mês, à situação, à data, à provisão e à posição de antes. */
export async function desfazerMudancaDeMes(entrada: Copia): Promise<Resultado> {
  const usuario = await exigirUsuario();
  // A linha volta do navegador: confere formato e dono, como no desfazer da exclusão.
  const v = copiaSchema.safeParse(entrada);
  if (!v.success || v.data.origem !== "lancamento" || v.data.linha.usuarioId !== usuario.id) return falha("Não foi possível desfazer.");
  const l = v.data.linha;
  if (l.provisaoId && !(await pertence(t.provisao, l.provisaoId, usuario.id))) return falha("Não foi possível desfazer.");
  const [voltou] = await db
    .update(t.lancamento)
    .set({ mes: l.mes, situacao: l.situacao, data: l.data, provisaoId: l.provisaoId, provisaoMes: l.provisaoMes, ordem: l.ordem })
    .where(and(eq(t.lancamento.id, l.id), eq(t.lancamento.usuarioId, usuario.id)))
    .returning({ id: t.lancamento.id });
  if (!voltou) return falha("Esse lançamento não existe mais.");
  refresh();
  return ok(undefined);
}

// ---------- Configurar cartão (fechamento e vencimento) ----------

const diaSchema = z.number().int().min(1, "Use um dia de 1 a 31.").max(31, "Use um dia de 1 a 31.").nullable();

export async function atualizarCartao(entrada: {
  id: string;
  nome: string;
  diaFechamento: number | null;
  diaVencimento: number | null;
}): Promise<Resultado> {
  const usuario = await exigirUsuario();
  const v = validar(
    z.object({ id: z.string().min(1), nome: textoSchema("o nome do cartão", 40), diaFechamento: diaSchema, diaVencimento: diaSchema }),
    entrada,
  );
  if ("erro" in v) return v.erro;
  const [atualizado] = await db
    .update(t.cartao)
    .set({ nome: v.dados.nome, diaFechamento: v.dados.diaFechamento, diaVencimento: v.dados.diaVencimento })
    .where(and(eq(t.cartao.id, v.dados.id), eq(t.cartao.usuarioId, usuario.id)))
    .returning({ id: t.cartao.id });
  if (!atualizado) return falha("Esse cartão não existe mais.");
  refresh();
  return ok(undefined);
}
