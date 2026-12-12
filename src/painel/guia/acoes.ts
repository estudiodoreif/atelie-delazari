"use server";

import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { requireUser } from "@/painel/auth";
import { db } from "@/painel/dinheiro/dados/db";
import { salvarRecorrente } from "@/painel/dinheiro/dados/acoes-recorrentes";
import * as t from "@/painel/dinheiro/dados/schema";
import { mesDeHoje } from "@/painel/dinheiro/lib/formato";
import { FIXAS_SUGERIDAS, type Guia, type PassoId } from "./conteudo";

/**
 * O guia de cada pessoa (12/12/2026): o que ela já viu e fez. Mora no próprio usuário (campo "guia"), então só
 * ela lê e escreve o seu. Os passos que dá para conferir nos dados (pedido anotado, Finanças começadas, contas
 * fixas lançadas) contam sozinhos, mesmo feitos fora do guia.
 */

async function eu() {
  const { payload, user } = await requireUser();
  return { payload, user, guia: ((user as { guia?: Guia | null }).guia ?? {}) as Guia };
}

const hoje = () => new Date().toISOString().slice(0, 10);

/** Junta o que mudou ao que já estava: passos e dicas somam, nunca apagam. */
export async function salvarGuia(patch: Partial<Guia>): Promise<Guia> {
  const { payload, user, guia } = await eu();
  const novo: Guia = {
    ...guia,
    ...patch,
    passos: { ...guia.passos, ...patch.passos },
    dicas: { ...guia.dicas, ...patch.dicas },
    licoes: { ...guia.licoes, ...patch.licoes },
  };
  await payload.update({ collection: "usuarios", id: user.id, data: { guia: novo } as never, user, overrideAccess: false });
  revalidatePath("/painel", "layout");
  return novo;
}

export async function marcarPasso(passo: PassoId): Promise<Guia> {
  return salvarGuia({ passos: { [passo]: hoje() } });
}

export async function marcarDica(chave: string): Promise<Guia> {
  return salvarGuia({ dicas: { [chave]: hoje() } });
}

/** Uma lição lida no Aprender. A primeira (separar) conta como primeiro passo. */
export async function marcarLicao(id: string): Promise<void> {
  const dia = hoje();
  await salvarGuia({ licoes: { [id.slice(0, 40)]: dia }, ...(id === "separar" ? { passos: { licao: dia } } : {}) });
}

/** Recomeça tudo (⌘K, "Recomeçar o guia"): as boas-vindas voltam e as dicas aparecem de novo. */
/** Volta a mostrar a lista de primeiros passos no Hoje (depois de "Esconder a lista"). */
export async function mostrarPassos(): Promise<Guia> {
  return salvarGuia({ passosDispensados: false });
}

export async function recomecarGuia(): Promise<Guia> {
  const { payload, user, guia } = await eu();
  const novo: Guia = { metaCasa: guia.metaCasa, passos: guia.passos, licoes: guia.licoes };
  await payload.update({ collection: "usuarios", id: user.id, data: { guia: novo } as never, user, overrideAccess: false });
  revalidatePath("/painel", "layout");
  return novo;
}

export type EstadoDosPassos = {
  feitos: Partial<Record<PassoId, boolean>>;
  temFinancas: boolean;
  whatsapp: string;
  metaCasa: number | null;
  dispensados: boolean;
};

/** Quais passos já estão feitos: marcados no guia ou conferidos nos dados. */
export async function estadoDosPassos(): Promise<EstadoDosPassos> {
  const { payload, user, guia } = await eu();
  const usuarioId = String(user.id);
  const [pedidos, conta, fixas, loja] = await Promise.all([
    payload.count({ collection: "pedidos", user, overrideAccess: false }),
    db.select({ id: t.conta.usuarioId }).from(t.conta).where(eq(t.conta.usuarioId, usuarioId)).limit(1),
    db.select({ id: t.recorrente.id }).from(t.recorrente).where(and(eq(t.recorrente.usuarioId, usuarioId), eq(t.recorrente.natureza, "despesa"))).limit(1),
    payload.findGlobal({ slug: "loja", depth: 0 }),
  ]);
  const marcado = (p: PassoId) => Boolean(guia.passos?.[p]);
  const feitos: EstadoDosPassos["feitos"] = {
    whatsapp: marcado("whatsapp"),
    produtos: marcado("produtos"),
    pedido: marcado("pedido") || pedidos.totalDocs > 0,
    financas: conta.length > 0,
    fixas: marcado("fixas") || fixas.length > 0,
    meta: guia.metaCasa != null,
    licao: marcado("licao"),
  };
  return { feitos, temFinancas: conta.length > 0, whatsapp: loja.whatsapp ?? "", metaCasa: guia.metaCasa ?? null, dispensados: Boolean(guia.passosDispensados) };
}

/** Passo "pedido", para treinar: um cliente e um pedido de exemplo, ainda no começo (não mexe nas Finanças). */
export async function criarPedidoDeExemplo(): Promise<number> {
  const { payload, user } = await eu();
  const opts = { user, overrideAccess: false } as const;
  const { docs: produtos } = await payload.find({ collection: "produtos", where: { publicado: { equals: true } }, sort: "ordem", limit: 1, depth: 0, ...opts });
  const produto = produtos[0];
  const cliente = await payload.create({
    collection: "clientes",
    data: { nome: "Cliente de exemplo", cidade: "Pode apagar depois", notas: "Criado pelo guia do painel, para treinar.", ativo: true } as never,
    ...opts,
  });
  const prazo = new Date(Date.now() + 20 * 864e5).toISOString();
  const pedido = await payload.create({
    collection: "pedidos",
    data: {
      titulo: "Pedido de exemplo",
      cliente: cliente.id,
      etapa: "novo",
      canal: "whatsapp",
      prazo,
      itens: [
        {
          produto: produto?.id ?? null,
          descricao: produto ? "" : "Tábua sob medida",
          quantidade: 1,
          precoUnitario: (produto?.preco as number | undefined) ?? 15000,
          personalizacao: "Gravar as iniciais no canto",
        },
      ],
      formaPagamento: "pix",
      entrega: "retirada",
      notas: "Pedido de exemplo do guia. Arraste pelo quadro para ver como funciona, e apague quando quiser.",
    } as never,
    ...opts,
  });
  await marcarPasso("pedido");
  return pedido.id as number;
}

/** Passo "fixas": as contas de todo mês que a pessoa preencheu, cada uma com a sua categoria. */
export async function salvarFixas(itens: { descricao: string; valor: number; categoria: string }[]): Promise<{ ok: boolean; erro?: string; criadas: number }> {
  const { user } = await eu();
  const usuarioId = String(user.id);
  const categorias = await db.select({ id: t.categoria.id, nome: t.categoria.nome }).from(t.categoria).where(eq(t.categoria.usuarioId, usuarioId));
  const idDa = new Map(categorias.map((c) => [c.nome, c.id]));
  let criadas = 0;
  for (const item of itens.filter((i) => i.valor > 0 && i.descricao.trim()).slice(0, FIXAS_SUGERIDAS.length + 6)) {
    const r = await salvarRecorrente({
      natureza: "despesa",
      descricao: item.descricao.trim().slice(0, 120),
      valor: Math.round(item.valor),
      forma: "fixa",
      mesInicio: mesDeHoje(),
      categoriaId: idDa.get(item.categoria) ?? null,
    });
    if (!r.ok) return { ok: false, erro: r.erro, criadas };
    criadas++;
  }
  await marcarPasso("fixas");
  return { ok: true, criadas };
}

/** Passo "meta": quanto a casa precisa por mês. */
export async function salvarMetaCasa(centavos: number): Promise<Guia> {
  return salvarGuia({ metaCasa: Math.max(0, Math.round(centavos)), passos: { meta: hoje() } });
}
