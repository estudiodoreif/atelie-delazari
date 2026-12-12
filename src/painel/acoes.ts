"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/painel/auth";
import { getIndiceBusca, getResumo, lancamentoLinha, pedidoCompleto, produtoLinha } from "@/painel/dados";
import type { Situacao } from "@/painel/opcoes";

// As ações do painel. Uma ação de servidor pode ser chamada por um POST direto, não só pelas telas, então
// cada uma confere a sessão de novo e grava como o usuário logado (overrideAccess: false): as regras de
// campo valem aqui também (o enquadramento das categorias, por exemplo, só o estúdio muda).

async function sessao() {
  const { payload, user } = await requireUser();
  return { payload, opts: { user, overrideAccess: false } as const };
}

/** As telas do painel que leem do servidor voltam a ler. */
const refazerPainel = () => revalidatePath("/painel", "layout");

export async function buscarResumo() {
  return getResumo();
}

export async function buscarIndice() {
  return getIndiceBusca();
}

// ——— Fotos

/** Sobe uma foto para a coleção de mídia e devolve o id e o endereço. */
export async function enviarFoto(form: FormData) {
  const { payload, opts } = await sessao();
  const arquivo = form.get("arquivo");
  if (!(arquivo instanceof File) || !arquivo.size) throw new Error("Nenhum arquivo.");
  if (!arquivo.type.startsWith("image/")) throw new Error("Envie uma imagem (PNG, WebP ou JPG).");
  if (arquivo.size > 8 * 1024 * 1024) throw new Error("A foto passa de 8 MB.");
  const doc = await payload.create({
    collection: "midia",
    data: { alt: String(form.get("alt") ?? "") },
    file: { data: Buffer.from(await arquivo.arrayBuffer()), mimetype: arquivo.type, name: arquivo.name, size: arquivo.size },
    ...opts,
  });
  return { id: doc.id, url: doc.url ?? "" };
}

// ——— Produtos

export type ProdutoDados = {
  nome: string;
  categoria: number | null;
  madeira: number | null;
  outrasMadeiras: number[];
  tecnica: string;
  genero: string;
  acabamento: string | null;
  chamada: string;
  descricao: string;
  cuidados: string;
  preco: number | null;
  precoPromocional: number | null;
  sobConsulta: boolean;
  situacao: Situacao;
  quantidade: number | null;
  prazoDias: number | null;
  medidas: { largura: number | null; altura: number | null; profundidade: number | null; diametro: number | null; peso: number | null };
  foto: number | null;
  galeria: number[];
  destaque: boolean;
  ordemDestaque: number | null;
  fundoDestaque: number | null;
  noKit: boolean;
  publicado: boolean;
};

export async function salvarProduto(id: number | null, dados: ProdutoDados) {
  const { payload, opts } = await sessao();
  const data = { ...dados, acabamento: (dados.acabamento || null) as never, tecnica: dados.tecnica as never, genero: dados.genero as never } as never;
  if (id) {
    await payload.update({ collection: "produtos", id, data, ...opts });
    refazerPainel();
    return id;
  }
  const { docs } = await payload.find({ collection: "produtos", sort: "-ordem", limit: 1, depth: 0 });
  const doc = await payload.create({ collection: "produtos", data: { ...(data as object), ordem: (docs[0]?.ordem ?? 0) + 1 } as never, ...opts });
  refazerPainel();
  return doc.id;
}

/** Uma mudança rápida na linha da lista: situação, publicado, preço ou quantidade. */
export async function mudarProduto(id: number, patch: Partial<Pick<ProdutoDados, "situacao" | "publicado" | "preco" | "quantidade" | "destaque">>) {
  const { payload, opts } = await sessao();
  const doc = await payload.update({ collection: "produtos", id, data: patch as never, depth: 1, ...opts });
  return produtoLinha(doc);
}

export async function reordenarProdutos(ids: number[]) {
  const { payload, opts } = await sessao();
  await Promise.all(ids.map((id, i) => payload.update({ collection: "produtos", id, data: { ordem: i + 1 }, ...opts })));
}

export async function apagarProduto(id: number) {
  const { payload, opts } = await sessao();
  await payload.delete({ collection: "produtos", id, ...opts });
  refazerPainel();
}

// ——— Categorias, madeiras, depoimentos e configurações

export async function salvarCategoria(id: number | null, dados: { nome: string; ordem: number; ativa: boolean; foto?: number | null }) {
  const { payload, opts } = await sessao();
  const doc = id
    ? await payload.update({ collection: "categorias", id, data: dados, ...opts })
    : await payload.create({ collection: "categorias", data: dados, ...opts });
  refazerPainel();
  return doc.id;
}

export async function apagarCategoria(id: number) {
  const { payload, opts } = await sessao();
  const { totalDocs } = await payload.count({ collection: "produtos", where: { categoria: { equals: id } } });
  if (totalDocs) throw new Error(`Há ${totalDocs} produto(s) nesta categoria. Mude-os de categoria antes.`);
  await payload.delete({ collection: "categorias", id, ...opts });
  refazerPainel();
}

export async function salvarMadeira(id: number | null, dados: { nome: string; frase: string; tom: string; descricao: string; ordem: number; ativa: boolean }) {
  const { payload, opts } = await sessao();
  const doc = id
    ? await payload.update({ collection: "madeiras", id, data: dados, ...opts })
    : await payload.create({ collection: "madeiras", data: dados, ...opts });
  refazerPainel();
  return doc.id;
}

export async function apagarMadeira(id: number) {
  const { payload, opts } = await sessao();
  const { totalDocs } = await payload.count({ collection: "produtos", where: { madeira: { equals: id } } });
  if (totalDocs) throw new Error(`Há ${totalDocs} produto(s) nesta madeira. Troque a madeira deles antes.`);
  await payload.delete({ collection: "madeiras", id, ...opts });
  refazerPainel();
}

export async function salvarDepoimento(id: number | null, dados: { nome: string; texto: string; estrelas: number; ordem: number; ativo: boolean }) {
  const { payload, opts } = await sessao();
  const doc = id
    ? await payload.update({ collection: "depoimentos", id, data: dados, ...opts })
    : await payload.create({ collection: "depoimentos", data: dados, ...opts });
  refazerPainel();
  return doc.id;
}

export async function apagarDepoimento(id: number) {
  const { payload, opts } = await sessao();
  await payload.delete({ collection: "depoimentos", id, ...opts });
  refazerPainel();
}

export async function salvarLoja(dados: Record<string, string | number | null>) {
  const { payload, opts } = await sessao();
  await payload.updateGlobal({ slug: "loja", data: dados as never, ...opts });
  refazerPainel();
}

// ——— Pedidos

export type PedidoDados = Partial<{
  titulo: string;
  cliente: number | null;
  etapa: string;
  canal: string | null;
  prazo: string | null;
  itens: { produto: number | null; descricao: string; madeira: number | null; quantidade: number; precoUnitario: number; personalizacao: string }[];
  desconto: number;
  frete: number;
  formaPagamento: string | null;
  sinal: number;
  sinalPagoEm: string | null;
  entrega: string | null;
  rastreio: string;
  entregueEm: string | null;
  notas: string;
  posicao: number;
}>;

export async function salvarPedido(id: number | null, dados: PedidoDados) {
  const { payload, opts } = await sessao();
  const data = dados as never;
  const doc = id
    ? await payload.update({ collection: "pedidos", id, data, depth: 1, ...opts })
    : await payload.create({ collection: "pedidos", data, depth: 1, ...opts });
  refazerPainel();
  return pedidoCompleto(await payload.findByID({ collection: "pedidos", id: doc.id, depth: 1 }));
}

/** Arrastar no quadro: a etapa nova e a ordem de cada pedido na coluna. */
export async function moverPedido(id: number, etapa: string, ordem: number[]) {
  const { payload, opts } = await sessao();
  await payload.update({ collection: "pedidos", id, data: { etapa: etapa as never }, ...opts });
  await Promise.all(ordem.map((pid, i) => payload.update({ collection: "pedidos", id: pid, data: { posicao: i }, ...opts })));
  refazerPainel();
}

export async function apagarPedido(id: number) {
  const { payload, opts } = await sessao();
  // Os lançamentos ainda não pagos que vieram dele saem junto; os pagos ficam, sem o vínculo.
  await payload.delete({ collection: "lancamentos", where: { and: [{ pedido: { equals: id } }, { pagoEm: { exists: false } }] }, ...opts });
  await payload.update({ collection: "lancamentos", where: { pedido: { equals: id } }, data: { pedido: null, chave: null }, ...opts });
  await payload.delete({ collection: "pedidos", id, ...opts });
  refazerPainel();
}

// ——— Clientes

export type ClienteDados = { nome: string; whatsapp: string; email: string; cidade: string; uf: string; origem: string | null; notas: string; ativo: boolean };

export async function salvarCliente(id: number | null, dados: ClienteDados) {
  const { payload, opts } = await sessao();
  const data = { ...dados, email: dados.email || null, origem: (dados.origem || null) as never, uf: dados.uf.toUpperCase().slice(0, 2) };
  const doc = id
    ? await payload.update({ collection: "clientes", id, data, ...opts })
    : await payload.create({ collection: "clientes", data, ...opts });
  refazerPainel();
  return doc.id;
}

export async function apagarCliente(id: number) {
  const { payload, opts } = await sessao();
  const { totalDocs } = await payload.count({ collection: "pedidos", where: { cliente: { equals: id } } });
  if (totalDocs) throw new Error(`${totalDocs} pedido(s) apontam para este cliente. Desative-o em vez de apagar.`);
  await payload.delete({ collection: "clientes", id, ...opts });
  refazerPainel();
}

// ——— Caixa

export type LancamentoDados = {
  tipo: string;
  descricao: string;
  categoria: string;
  valor: number;
  vencimento: string;
  pagoEm: string | null;
  forma: string | null;
  pedido?: number | null;
  cliente?: number | null;
};

export async function salvarLancamento(id: number | null, dados: LancamentoDados) {
  const { payload, opts } = await sessao();
  const data = { ...dados, forma: (dados.forma || null) as never, tipo: dados.tipo as never, categoria: dados.categoria as never };
  const doc = id
    ? await payload.update({ collection: "lancamentos", id, data, depth: 1, ...opts })
    : await payload.create({ collection: "lancamentos", data, depth: 1, ...opts });
  refazerPainel();
  return lancamentoLinha(doc);
}

export async function marcarPago(id: number, dia: string | null) {
  const { payload, opts } = await sessao();
  const doc = await payload.update({ collection: "lancamentos", id, data: { pagoEm: dia }, depth: 1, ...opts });
  // O sinal de um pedido recebido aqui aparece como pago na ficha do pedido também.
  const sinal = doc.chave?.match(/^pedido:(\d+):sinal$/);
  if (sinal) await payload.update({ collection: "pedidos", id: Number(sinal[1]), data: { sinalPagoEm: dia }, ...opts });
  refazerPainel();
  return lancamentoLinha(doc);
}

export async function apagarLancamento(id: number) {
  const { payload, opts } = await sessao();
  await payload.delete({ collection: "lancamentos", id, ...opts });
  refazerPainel();
}
