import "server-only";
import { eq, inArray } from "drizzle-orm";
import { z } from "zod";
import { db } from "./db";
import * as t from "./schema";

// Backup completo da conta (T46, portabilidade da LGPD): tudo o que o usuário cadastrou, num JSON.
// Restaurar substitui os dados da conta logada; os ids são recriados, para não colidir entre bancos.

// Identificador interno: fica com o nome antigo para os backups já baixados continuarem restaurando.
export const FORMATO_BACKUP = "app-financeiro-backup";

export async function montarBackup(usuarioId: string) {
  const [conta] = await db.select().from(t.conta).where(eq(t.conta.usuarioId, usuarioId));
  const [cartoes, categorias, provisoes, recorrentes, compras, lancamentos, receitas, recebimentosPJ, ajustes, conferencias] = await Promise.all([
    db.select().from(t.cartao).where(eq(t.cartao.usuarioId, usuarioId)),
    db.select().from(t.categoria).where(eq(t.categoria.usuarioId, usuarioId)),
    db.select().from(t.provisao).where(eq(t.provisao.usuarioId, usuarioId)),
    db.select().from(t.recorrente).where(eq(t.recorrente.usuarioId, usuarioId)),
    db.select().from(t.compraParcelada).where(eq(t.compraParcelada.usuarioId, usuarioId)),
    db.select().from(t.lancamento).where(eq(t.lancamento.usuarioId, usuarioId)),
    db.select().from(t.receita).where(eq(t.receita.usuarioId, usuarioId)),
    db.select().from(t.recebimentoPJ).where(eq(t.recebimentoPJ.usuarioId, usuarioId)),
    db.select().from(t.ajuste).where(eq(t.ajuste.usuarioId, usuarioId)),
    db.select().from(t.conferencia).where(eq(t.conferencia.usuarioId, usuarioId)),
  ]);
  const ids = (l: { id: string }[]) => l.map((x) => x.id);
  const [excProvisoes, excRecorrentes, parcelas] = await Promise.all([
    provisoes.length ? db.select().from(t.provisaoExcecao).where(inArray(t.provisaoExcecao.provisaoId, ids(provisoes))) : [],
    recorrentes.length ? db.select().from(t.recorrenteExcecao).where(inArray(t.recorrenteExcecao.recorrenteId, ids(recorrentes))) : [],
    compras.length ? db.select().from(t.parcela).where(inArray(t.parcela.compraId, ids(compras))) : [],
  ]);
  const sem = <T extends object>(o: T, ...chaves: string[]) => Object.fromEntries(Object.entries(o).filter(([k]) => !chaves.includes(k)));

  return {
    formato: FORMATO_BACKUP,
    versao: 1,
    exportadoEm: new Date().toISOString(),
    conta: conta ? { nome: conta.nome, saldoInicial: conta.saldoInicial, mesInicio: conta.mesInicio } : null,
    cartoes: cartoes.map((c) => sem(c, "usuarioId", "criadoEm")),
    categorias: categorias.map((c) => sem(c, "usuarioId")),
    provisoes: provisoes.map((p) => ({ ...sem(p, "usuarioId", "criadoEm"), excecoes: excProvisoes.filter((e) => e.provisaoId === p.id).map((e) => sem(e, "provisaoId")) })),
    recorrentes: recorrentes.map((r) => ({ ...sem(r, "usuarioId", "criadoEm"), excecoes: excRecorrentes.filter((e) => e.recorrenteId === r.id).map((e) => sem(e, "recorrenteId")) })),
    compras: compras.map((c) => ({ ...sem(c, "usuarioId", "criadoEm"), parcelas: parcelas.filter((p) => p.compraId === c.id).map((p) => sem(p, "compraId")) })),
    lancamentos: lancamentos.map((l) => sem(l, "id", "usuarioId", "atualizadoEm")),
    receitas: receitas.map((r) => sem(r, "id", "usuarioId", "atualizadoEm")),
    recebimentosPJ: recebimentosPJ.map((r) => sem(r, "id", "usuarioId")),
    ajustes: ajustes.map((a) => sem(a, "id", "usuarioId")),
    conferencias: conferencias.map((c) => sem(c, "id", "usuarioId")),
  };
}

// ---------- Validação do arquivo ----------

const mes = z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/);
const mesOpc = mes.nullable().optional();
const cent = z.number().int().refine(Number.isSafeInteger);
const id = z.string().min(1).max(64);
const idOpc = id.nullable().optional();
const texto = (max = 200) => z.string().max(max);
const forma = z.enum(["fixa", "debito", "cartao"]);
const quando = z.coerce.date().optional();

const esquema = z.object({
  formato: z.literal(FORMATO_BACKUP),
  versao: z.literal(1),
  conta: z.object({ nome: texto(40).min(1), saldoInicial: cent, mesInicio: mes }),
  cartoes: z.array(z.object({ id, nome: texto(40).min(1), diaFechamento: z.number().int().min(1).max(31).nullable().optional(), diaVencimento: z.number().int().min(1).max(31).nullable().optional(), arquivado: z.boolean().default(false) })).max(50),
  categorias: z.array(z.object({ id, nome: texto(40).min(1), oculta: z.boolean().default(false), cor: z.number().int().min(1).max(8).nullable().optional(), lado: z.enum(["casa", "atelie"]).default("casa") })).max(100),
  provisoes: z.array(z.object({
    id, nome: texto(120).min(1), estimado: cent, mesInicio: mes, mesFim: mesOpc, forma: forma.default("debito"), cartaoId: idOpc, categoriaId: idOpc,
    excecoes: z.array(z.object({ mes, estimado: cent.nullable().optional(), removida: z.boolean().default(false), encerrada: z.boolean().default(false) })).max(600),
  })).max(500),
  recorrentes: z.array(z.object({
    id, natureza: z.enum(["despesa", "receita"]), descricao: texto(120).min(1), valor: cent, mesInicio: mes, mesFim: mesOpc, forma: forma.nullable().optional(), cartaoId: idOpc,
    tipoReceita: z.enum(["salario", "outras", "resgate"]).nullable().optional(), categoriaId: idOpc, diaVencimento: z.number().int().min(1).max(31).nullable().optional(),
    excecoes: z.array(z.object({ mes, valor: cent.nullable().optional(), removida: z.boolean().default(false), situacao: z.enum(["prevista", "paga", "recebida"]).nullable().optional(), jaNoSaldoInicial: z.boolean().default(false) })).max(600),
  })).max(500),
  compras: z.array(z.object({
    id, descricao: texto(120).min(1), cartaoId: id, categoriaId: idOpc,
    // Data da compra (item 2.1); backups antigos vêm sem.
    data: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional(),
    parcelas: z.array(z.object({ numero: z.number().int().min(1), total: z.number().int().min(1), mes, valor: cent, situacao: z.enum(["prevista", "paga"]), provisaoId: idOpc, provisaoMes: mesOpc, jaNoSaldoInicial: z.boolean().default(false), ordem: z.number().int().nullable().optional() })).max(120),
  })).max(1000),
  lancamentos: z.array(z.object({
    descricao: texto(120).min(1), valor: cent, mes, forma, cartaoId: idOpc, situacao: z.enum(["prevista", "paga"]), estorno: z.boolean().default(false), categoriaId: idOpc,
    provisaoId: idOpc, provisaoMes: mesOpc, jaNoSaldoInicial: z.boolean().default(false), data: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional(), observacao: texto(500).nullable().optional(), ordem: z.number().int().nullable().optional(), criadoEm: quando,
  })).max(20000),
  receitas: z.array(z.object({ tipo: z.enum(["salario", "outras", "resgate"]), descricao: texto(120).nullable().optional(), valor: cent, mes, situacao: z.enum(["prevista", "recebida"]), criadoEm: quando })).max(5000),
  recebimentosPJ: z.array(z.object({ descricao: texto(120).min(1), valor: cent, mes, situacao: z.enum(["prevista", "recebida"]), criadoEm: quando })).max(5000),
  ajustes: z.array(z.object({ mes, valor: cent, motivo: texto(200).min(1), criadoEm: quando })).max(2000),
  conferencias: z.array(z.object({ mes, saldoBanco: cent, saldoEsperado: cent, data: z.string().regex(/^\d{4}-\d{2}-\d{2}$/), criadoEm: quando })).max(2000),
});

export type Backup = z.infer<typeof esquema>;

export function lerBackup(conteudo: string): { ok: true; backup: Backup } | { ok: false; erro: string } {
  let json: unknown;
  try {
    json = JSON.parse(conteudo);
  } catch {
    return { ok: false, erro: "Esse arquivo não é um backup das Finanças." };
  }
  const r = esquema.safeParse(json);
  if (!r.success) return { ok: false, erro: "Esse arquivo não é um backup válido das Finanças, ou está corrompido." };
  return { ok: true, backup: r.data };
}

/** Substitui todos os dados financeiros da conta pelos do backup, numa transação só. O login não muda. */
export async function restaurarBackup(usuarioId: string, b: Backup) {
  const novo = () => crypto.randomUUID();
  const mapa = <T extends { id: string }>(lista: T[]) => new Map(lista.map((x) => [x.id, novo()]));
  const mCartao = mapa(b.cartoes);
  const mCategoria = mapa(b.categorias);
  const mProvisao = mapa(b.provisoes);
  const ref = (m: Map<string, string>, v: string | null | undefined) => (v ? (m.get(v) ?? null) : null);

  await db.transaction(async (tx) => {
    for (const tabela of [t.lancamento, t.receita, t.recebimentoPJ, t.ajuste, t.conferencia, t.compraParcelada, t.recorrente, t.provisao, t.cartao, t.categoria, t.conta] as const) {
      await tx.delete(tabela).where(eq(tabela.usuarioId, usuarioId));
    }
    await tx.insert(t.conta).values({ usuarioId, ...b.conta, primeiroUsoConcluido: true, tourVisto: false });
    if (b.cartoes.length) {
      await tx.insert(t.cartao).values(b.cartoes.map((c) => ({ id: mCartao.get(c.id)!, usuarioId, nome: c.nome, diaFechamento: c.diaFechamento ?? null, diaVencimento: c.diaVencimento ?? null, arquivado: c.arquivado })));
    }
    if (b.categorias.length) {
      await tx.insert(t.categoria).values(b.categorias.map((c) => ({ id: mCategoria.get(c.id)!, usuarioId, nome: c.nome, oculta: c.oculta, cor: c.cor ?? null, lado: c.lado })));
    }
    for (const p of b.provisoes) {
      const idP = mProvisao.get(p.id)!;
      const cartaoId = ref(mCartao, p.cartaoId);
      await tx.insert(t.provisao).values({ id: idP, usuarioId, nome: p.nome, estimado: p.estimado, mesInicio: p.mesInicio, mesFim: p.mesFim ?? null, forma: cartaoId ? "cartao" : p.forma === "cartao" ? "debito" : p.forma, cartaoId, categoriaId: ref(mCategoria, p.categoriaId) });
      if (p.excecoes.length) await tx.insert(t.provisaoExcecao).values(p.excecoes.map((e) => ({ provisaoId: idP, mes: e.mes, estimado: e.estimado ?? null, removida: e.removida, encerrada: e.encerrada })));
    }
    for (const r of b.recorrentes) {
      const idR = novo();
      await tx.insert(t.recorrente).values({ id: idR, usuarioId, natureza: r.natureza, descricao: r.descricao, valor: r.valor, mesInicio: r.mesInicio, mesFim: r.mesFim ?? null, forma: r.forma ?? null, cartaoId: ref(mCartao, r.cartaoId), tipoReceita: r.tipoReceita ?? null, categoriaId: ref(mCategoria, r.categoriaId), diaVencimento: r.diaVencimento ?? null });
      if (r.excecoes.length) await tx.insert(t.recorrenteExcecao).values(r.excecoes.map((e) => ({ recorrenteId: idR, mes: e.mes, valor: e.valor ?? null, removida: e.removida, situacao: e.situacao ?? null, jaNoSaldoInicial: e.jaNoSaldoInicial })));
    }
    for (const c of b.compras) {
      const idC = novo();
      await tx.insert(t.compraParcelada).values({ id: idC, usuarioId, descricao: c.descricao, cartaoId: ref(mCartao, c.cartaoId)!, categoriaId: ref(mCategoria, c.categoriaId), data: c.data ?? null });
      if (c.parcelas.length) await tx.insert(t.parcela).values(c.parcelas.map((p) => ({ compraId: idC, numero: p.numero, total: p.total, mes: p.mes, valor: p.valor, situacao: p.situacao, provisaoId: ref(mProvisao, p.provisaoId), provisaoMes: p.provisaoId && mProvisao.has(p.provisaoId) ? (p.provisaoMes ?? null) : null, jaNoSaldoInicial: p.jaNoSaldoInicial, ordem: p.ordem ?? null })));
    }
    const lotes = <T,>(lista: T[], n = 500) => Array.from({ length: Math.ceil(lista.length / n) }, (_, i) => lista.slice(i * n, i * n + n));
    for (const lote of lotes(b.lancamentos)) {
      await tx.insert(t.lancamento).values(
        lote.map((l) => {
          const provisaoId = ref(mProvisao, l.provisaoId);
          return { usuarioId, descricao: l.descricao, valor: l.valor, mes: l.mes, forma: l.forma, cartaoId: l.forma === "cartao" ? ref(mCartao, l.cartaoId) : null, situacao: l.situacao, estorno: l.estorno, categoriaId: ref(mCategoria, l.categoriaId), provisaoId, provisaoMes: provisaoId ? (l.provisaoMes ?? null) : null, jaNoSaldoInicial: l.jaNoSaldoInicial, data: l.data ?? null, observacao: l.observacao ?? null, ordem: l.ordem ?? null, ...(l.criadoEm ? { criadoEm: l.criadoEm } : {}) };
        }),
      );
    }
    if (b.receitas.length) await tx.insert(t.receita).values(b.receitas.map((r) => ({ usuarioId, tipo: r.tipo, descricao: r.descricao ?? null, valor: r.valor, mes: r.mes, situacao: r.situacao, ...(r.criadoEm ? { criadoEm: r.criadoEm } : {}) })));
    if (b.recebimentosPJ.length) await tx.insert(t.recebimentoPJ).values(b.recebimentosPJ.map((r) => ({ usuarioId, descricao: r.descricao, valor: r.valor, mes: r.mes, situacao: r.situacao, ...(r.criadoEm ? { criadoEm: r.criadoEm } : {}) })));
    if (b.ajustes.length) await tx.insert(t.ajuste).values(b.ajustes.map((a) => ({ usuarioId, mes: a.mes, valor: a.valor, motivo: a.motivo, ...(a.criadoEm ? { criadoEm: a.criadoEm } : {}) })));
    if (b.conferencias.length) await tx.insert(t.conferencia).values(b.conferencias.map((c) => ({ usuarioId, mes: c.mes, saldoBanco: c.saldoBanco, saldoEsperado: c.saldoEsperado, data: c.data, ...(c.criadoEm ? { criadoEm: c.criadoEm } : {}) })));
  });
}
