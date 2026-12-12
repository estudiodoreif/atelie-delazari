import { randomUUID } from "node:crypto";
import type { Payload, PayloadRequest } from "payload";
import { ETAPAS_EM_ANDAMENTO } from "./opcoes";

/**
 * O ateliê dentro das Finanças (12/12/2026, "tudo num lugar só"): o dinheiro dos pedidos entra como
 * recebimento do ateliê (dinheiro.recebimento_pj) nas Finanças do dono. Um pedido confirmado vira até duas
 * linhas, o sinal e o restante, ligadas a ele por pedido_id e parte; o dono marca como recebido lá, e o sinal
 * pago volta para a ficha do pedido (e o contrário).
 *
 * Fica fora do "server-only" porque roda também no hook do Payload (que o `payload migrate` carrega): fala
 * com o banco pela conexão do próprio Payload.
 */

type Banco = { query: (sql: string, params?: unknown[]) => Promise<{ rows: Record<string, unknown>[] }> };
const banco = (payload: Payload) => (payload.db as unknown as { pool: Banco }).pool;

type PedidoParaFinancas = {
  id: number;
  numero?: number | null;
  titulo?: string | null;
  etapa?: string | null;
  total?: number | null;
  sinal?: number | null;
  sinalPagoEm?: string | null;
  prazo?: string | null;
};

/** De quem são as Finanças do ateliê: o dono mais antigo. Sem dono, de ninguém: o estúdio nunca recebe. */
export async function donoDasFinancas(payload: Payload, req?: PayloadRequest): Promise<string | null> {
  const { docs } = await payload.find({
    collection: "usuarios",
    where: { papel: { equals: "dono" } },
    sort: "createdAt",
    limit: 1,
    depth: 0,
    overrideAccess: true,
    req,
  });
  return docs[0] ? String(docs[0].id) : null;
}

const dia = (data?: string | null) => (data ? data.slice(0, 10) : new Date().toISOString().slice(0, 10));

/** As linhas que o pedido deve ter agora (vazio se ainda não foi confirmado, ou se foi cancelado). */
function partesDoPedido(p: PedidoParaFinancas) {
  const entrou = ETAPAS_EM_ANDAMENTO.includes(p.etapa as never) || p.etapa === "entregue";
  const total = p.total ?? 0;
  if (!entrou || total <= 0) return [];
  const nome = `#${p.numero ?? p.id} ${p.titulo || "Pedido"}`;
  const sinal = Math.min(Math.max(p.sinal ?? 0, 0), total);
  const partes: { parte: "sinal" | "restante"; descricao: string; valor: number; vencimento: string; recebida: boolean | null }[] = [];
  if (sinal > 0) partes.push({ parte: "sinal", descricao: `${nome} · sinal`, valor: sinal, vencimento: dia(p.sinalPagoEm), recebida: Boolean(p.sinalPagoEm) });
  // O restante: quem diz se chegou é o dono, nas Finanças (null = não mexe na situação).
  if (total - sinal > 0) partes.push({ parte: "restante", descricao: sinal > 0 ? `${nome} · restante` : nome, valor: total - sinal, vencimento: dia(p.prazo), recebida: null });
  return partes;
}

/**
 * Deixa as Finanças do dono iguais ao pedido. Idempotente: cria o que falta, acerta valor, mês e vencimento do
 * que ainda não foi recebido e tira o que não cabe mais (pedido cancelado, sinal zerado). O que já foi recebido
 * nunca some: no cancelamento, perde só o vínculo.
 */
export async function sincronizarPedido(payload: Payload, pedido: PedidoParaFinancas, req?: PayloadRequest) {
  const dono = await donoDasFinancas(payload, req);
  if (!dono) return;
  const db = banco(payload);
  const { rows } = await db.query(`select id, parte, situacao from dinheiro.recebimento_pj where pedido_id = $1`, [pedido.id]);
  const existentes = new Map(rows.map((r) => [r.parte as string, r as { id: string; situacao: string }]));
  const partes = partesDoPedido(pedido);

  for (const p of partes) {
    const atual = existentes.get(p.parte);
    const situacao = p.recebida === null ? null : p.recebida ? "recebida" : "prevista";
    if (!atual) {
      await db.query(
        `insert into dinheiro.recebimento_pj (id, usuario_id, descricao, valor, mes, situacao, pedido_id, parte, vencimento) values ($1,$2,$3,$4,$5,$6,$7,$8,$9)`,
        [randomUUID(), dono, p.descricao, p.valor, p.vencimento.slice(0, 7), situacao ?? "prevista", pedido.id, p.parte, p.vencimento],
      );
    } else if (atual.situacao === "prevista" || situacao !== null) {
      // Recebido fica como está (valor e mês do dia em que entrou), a menos que o sinal tenha sido desmarcado.
      const mexe = atual.situacao === "prevista" || situacao === "prevista";
      await db.query(
        mexe
          ? `update dinheiro.recebimento_pj set descricao = $2, valor = $3, mes = $4, vencimento = $5, situacao = coalesce($6, situacao) where id = $1`
          : `update dinheiro.recebimento_pj set descricao = $2 where id = $1`,
        mexe ? [atual.id, p.descricao, p.valor, p.vencimento.slice(0, 7), p.vencimento, situacao] : [atual.id, p.descricao],
      );
    }
  }
  for (const [parte, linha] of existentes) {
    if (partes.some((p) => p.parte === parte)) continue;
    if (linha.situacao === "prevista") await db.query(`delete from dinheiro.recebimento_pj where id = $1`, [linha.id]);
    else await db.query(`update dinheiro.recebimento_pj set pedido_id = null, parte = null where id = $1`, [linha.id]);
  }
}

/** Antes de apagar um pedido: o que não foi recebido sai; o recebido fica nas Finanças, sem o vínculo. */
export async function soltarPedido(payload: Payload, pedidoId: number) {
  const db = banco(payload);
  await db.query(`delete from dinheiro.recebimento_pj where pedido_id = $1 and situacao = 'prevista'`, [pedidoId]);
  await db.query(`update dinheiro.recebimento_pj set pedido_id = null, parte = null where pedido_id = $1`, [pedidoId]);
}

/** Todos os pedidos de uma vez: quando o dono começa as Finanças, os pedidos que já estavam andando entram. */
export async function sincronizarTodosOsPedidos(payload: Payload) {
  const { docs } = await payload.find({ collection: "pedidos", depth: 0, pagination: false, overrideAccess: true });
  for (const p of docs) await sincronizarPedido(payload, p as PedidoParaFinancas);
}

export type AReceber = { id: string; pedidoId: number; descricao: string; valor: number; vencimento: string };

/** O que os pedidos ainda vão pagar, do vencimento mais perto para o mais longe (o Hoje e a barra lateral). */
export async function aReceberDosPedidos(payload: Payload): Promise<AReceber[]> {
  const { rows } = await banco(payload).query(
    `select id, pedido_id, descricao, valor, to_char(vencimento, 'YYYY-MM-DD') as vencimento from dinheiro.recebimento_pj
      where pedido_id is not null and situacao = 'prevista' order by vencimento asc nulls last`,
  );
  return rows.map((r) => ({ id: String(r.id), pedidoId: Number(r.pedido_id), descricao: String(r.descricao), valor: Number(r.valor), vencimento: String(r.vencimento ?? "") }));
}

/** O sinal marcado como recebido (ou desmarcado) nas Finanças volta para a ficha do pedido. */
export async function sinalMudouNasFinancas(payload: Payload, recebimentoId: string) {
  const { rows } = await banco(payload).query(`select pedido_id, parte, situacao from dinheiro.recebimento_pj where id = $1`, [recebimentoId]);
  const r = rows[0];
  if (!r?.pedido_id || r.parte !== "sinal") return;
  const sinalPagoEm = r.situacao === "recebida" ? new Date().toISOString() : null;
  await payload.update({ collection: "pedidos", id: Number(r.pedido_id), data: { sinalPagoEm }, overrideAccess: true });
}
