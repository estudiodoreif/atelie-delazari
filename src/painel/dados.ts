import "server-only";
import type { Payload } from "payload";
import { cache } from "react";
import type { Cliente, Lancamento, Madeira, Midia, Pedido, Produto } from "@/payload-types";
import { requireUser } from "@/painel/auth";
import { ETAPAS_EM_ANDAMENTO, type EtapaPedido } from "@/painel/opcoes";
import { hoje, soDia } from "@/painel/formato";
import type { BuscaItem, ClienteLinha, ItemPedido, LancamentoLinha, Opcao, PedidoCard, PedidoCompleto, ProdutoLinha, SidebarSummary } from "@/painel/types";

// As leituras do painel. Pela Local API, sempre depois de conferir a sessão: nada daqui chega sem login.

const url = (m: number | Midia | null | undefined) => (m && typeof m === "object" ? (m.url ?? "") : "");
const nomeDe = (r: unknown, campo = "nome") => (r && typeof r === "object" ? String((r as Record<string, unknown>)[campo] ?? "") : "");
const idDe = (r: unknown) => (r && typeof r === "object" ? ((r as { id: number }).id ?? null) : typeof r === "number" ? r : null);

export function produtoLinha(p: Produto): ProdutoLinha {
  return {
    id: p.id,
    nome: p.nome,
    foto: url(p.foto),
    categoria: nomeDe(p.categoria),
    madeira: nomeDe(p.madeira),
    preco: p.preco ?? null,
    situacao: p.situacao,
    quantidade: p.quantidade ?? null,
    publicado: Boolean(p.publicado),
    destaque: Boolean(p.destaque),
    atualizado: p.updatedAt,
  };
}

function itensDe(p: Pedido): ItemPedido[] {
  return (p.itens ?? []).map((i) => ({
    produto: idDe(i.produto),
    descricao: i.descricao || nomeDe(i.produto),
    madeira: idDe(i.madeira),
    quantidade: i.quantidade ?? 1,
    precoUnitario: i.precoUnitario ?? 0,
    personalizacao: i.personalizacao ?? "",
  }));
}

export function pedidoCard(p: Pedido): PedidoCard {
  const itens = itensDe(p);
  const cliente = p.cliente && typeof p.cliente === "object" ? { id: p.cliente.id, nome: p.cliente.nome } : null;
  const pecas = itens.reduce((n, i) => n + i.quantidade, 0);
  return {
    id: p.id,
    numero: p.numero ?? 0,
    titulo: p.titulo ?? "",
    cliente,
    etapa: p.etapa as EtapaPedido,
    canal: p.canal ?? null,
    prazo: soDia(p.prazo),
    total: p.total ?? 0,
    sinal: p.sinal ?? 0,
    itens,
    resumo: itens.length ? `${itens[0].descricao}${itens.length > 1 ? ` + ${pecas - itens[0].quantidade}` : itens[0].quantidade > 1 ? ` ×${itens[0].quantidade}` : ""}` : "",
    posicao: p.posicao ?? 0,
  };
}

export function pedidoCompleto(p: Pedido): PedidoCompleto {
  return {
    ...pedidoCard(p),
    desconto: p.desconto ?? 0,
    frete: p.frete ?? 0,
    formaPagamento: p.formaPagamento ?? null,
    sinalPagoEm: soDia(p.sinalPagoEm),
    entrega: p.entrega ?? null,
    rastreio: p.rastreio ?? "",
    entregueEm: soDia(p.entregueEm),
    notas: p.notas ?? "",
  };
}

export function lancamentoLinha(l: Lancamento): LancamentoLinha {
  const pedido = l.pedido && typeof l.pedido === "object" ? { id: l.pedido.id, numero: l.pedido.numero ?? 0 } : null;
  const cliente = l.cliente && typeof l.cliente === "object" ? { id: l.cliente.id, nome: l.cliente.nome } : null;
  return {
    id: l.id,
    tipo: l.tipo,
    descricao: l.descricao,
    categoria: l.categoria,
    valor: l.valor,
    vencimento: soDia(l.vencimento) ?? hoje(),
    pagoEm: soDia(l.pagoEm),
    forma: l.forma ?? null,
    pedido,
    cliente,
  };
}

async function contar(payload: Payload, collection: "pedidos" | "produtos" | "lancamentos", where: object) {
  return (await payload.count({ collection, where: where as never })).totalDocs;
}

/** Os números da barra lateral e das abas. */
export const getResumo = cache(async (): Promise<SidebarSummary> => {
  const { payload } = await requireUser();
  const dia = hoje();
  const [pedidosAtrasados, pedidosAbertos, novosContatos, esgotados, aReceberAtrasado] = await Promise.all([
    contar(payload, "pedidos", { and: [{ etapa: { in: ETAPAS_EM_ANDAMENTO } }, { prazo: { less_than: dia } }] }),
    contar(payload, "pedidos", { etapa: { in: ETAPAS_EM_ANDAMENTO } }),
    contar(payload, "pedidos", { etapa: { equals: "novo" } }),
    contar(payload, "produtos", { and: [{ situacao: { equals: "esgotado" } }, { publicado: { equals: true } }] }),
    contar(payload, "lancamentos", { and: [{ tipo: { equals: "entrada" } }, { pagoEm: { exists: false } }, { vencimento: { less_than: dia } }] }),
  ]);
  return { pedidosAtrasados, pedidosAbertos, novosContatos, esgotados, aReceberAtrasado };
});

export async function getProdutos() {
  const { payload } = await requireUser();
  const { docs } = await payload.find({ collection: "produtos", sort: "ordem", depth: 1, pagination: false });
  return docs.map(produtoLinha);
}

export async function getProduto(id: number) {
  const { payload } = await requireUser();
  try {
    return await payload.findByID({ collection: "produtos", id, depth: 1 });
  } catch {
    return null;
  }
}

/** As listas dos campos de escolha: categorias e madeiras (com o tom, para a amostra). */
export async function getOpcoesLoja() {
  const { payload } = await requireUser();
  const [categorias, madeiras] = await Promise.all([
    payload.find({ collection: "categorias", sort: "ordem", depth: 0, pagination: false }),
    payload.find({ collection: "madeiras", sort: "ordem", depth: 0, pagination: false }),
  ]);
  return {
    categorias: categorias.docs.map((c) => ({ id: c.id, nome: c.nome })),
    madeiras: madeiras.docs.map((m: Madeira) => ({ id: m.id, nome: m.nome, tom: m.tom ?? "", frase: m.frase })),
  };
}

export async function getCategorias() {
  const { payload } = await requireUser();
  const [cats, produtos] = await Promise.all([
    payload.find({ collection: "categorias", sort: "ordem", depth: 1, pagination: false }),
    payload.find({ collection: "produtos", depth: 0, pagination: false, select: { categoria: true } }),
  ]);
  return cats.docs.map((c) => ({
    id: c.id,
    nome: c.nome,
    foto: url(c.foto),
    ordem: c.ordem ?? 0,
    ativa: Boolean(c.ativa),
    enquadramento: c.enquadramento ?? null,
    produtos: produtos.docs.filter((p) => idDe(p.categoria) === c.id).length,
  }));
}

export async function getMadeiras() {
  const { payload } = await requireUser();
  const [madeiras, produtos] = await Promise.all([
    payload.find({ collection: "madeiras", sort: "ordem", depth: 0, pagination: false }),
    payload.find({ collection: "produtos", depth: 0, pagination: false, select: { madeira: true } }),
  ]);
  return madeiras.docs.map((m) => ({
    id: m.id,
    nome: m.nome,
    frase: m.frase,
    tom: m.tom ?? "",
    descricao: m.descricao ?? "",
    ordem: m.ordem ?? 0,
    ativa: Boolean(m.ativa),
    produtos: produtos.docs.filter((p) => idDe(p.madeira) === m.id).length,
  }));
}

export async function getDepoimentos() {
  const { payload } = await requireUser();
  const { docs } = await payload.find({ collection: "depoimentos", sort: "ordem", depth: 0, pagination: false });
  return docs.map((d) => ({ id: d.id, nome: d.nome, texto: d.texto, estrelas: d.estrelas, ordem: d.ordem ?? 0, ativo: Boolean(d.ativo) }));
}

export async function getLoja() {
  const { payload } = await requireUser();
  return payload.findGlobal({ slug: "loja", depth: 0 });
}

export async function getPedidos() {
  const { payload } = await requireUser();
  const { docs } = await payload.find({ collection: "pedidos", sort: "-numero", depth: 1, pagination: false });
  return docs.map(pedidoCard);
}

export async function getPedido(id: number) {
  const { payload } = await requireUser();
  try {
    return pedidoCompleto(await payload.findByID({ collection: "pedidos", id, depth: 1 }));
  } catch {
    return null;
  }
}

/** O que o formulário de pedido precisa para escolher: clientes, produtos (com preço) e madeiras. */
export async function getOpcoesPedido() {
  const { payload } = await requireUser();
  const [clientes, produtos, madeiras] = await Promise.all([
    payload.find({ collection: "clientes", sort: "nome", depth: 0, pagination: false, select: { nome: true, whatsapp: true } }),
    payload.find({ collection: "produtos", sort: "nome", depth: 0, pagination: false, select: { nome: true, preco: true, precoPromocional: true, madeira: true } }),
    payload.find({ collection: "madeiras", sort: "ordem", depth: 0, pagination: false, select: { nome: true } }),
  ]);
  return {
    clientes: clientes.docs.map((c) => ({ id: c.id, nome: c.nome, whatsapp: c.whatsapp ?? "" })),
    produtos: produtos.docs.map((p) => ({ id: p.id, nome: p.nome, preco: p.precoPromocional ?? p.preco ?? 0, madeira: idDe(p.madeira) })),
    madeiras: madeiras.docs.map((m) => ({ id: m.id, nome: m.nome })) as Opcao[],
  };
}

export async function getClientes(): Promise<ClienteLinha[]> {
  const { payload } = await requireUser();
  const [clientes, pedidos] = await Promise.all([
    payload.find({ collection: "clientes", sort: "nome", depth: 0, pagination: false }),
    payload.find({ collection: "pedidos", depth: 0, pagination: false, select: { cliente: true, total: true, etapa: true } }),
  ]);
  return clientes.docs.map((c: Cliente) => {
    const deles = pedidos.docs.filter((p) => idDe(p.cliente) === c.id && p.etapa !== "cancelado");
    return {
      id: c.id,
      nome: c.nome,
      whatsapp: c.whatsapp ?? "",
      email: c.email ?? "",
      cidade: c.cidade ?? "",
      uf: c.uf ?? "",
      origem: c.origem ?? null,
      notas: c.notas ?? "",
      ativo: c.ativo ?? true,
      pedidos: deles.length,
      gasto: deles.filter((p) => p.etapa === "entregue").reduce((s, p) => s + (p.total ?? 0), 0),
    };
  });
}

export async function getCliente(id: number) {
  const clientes = await getClientes();
  const cliente = clientes.find((c) => c.id === id);
  if (!cliente) return null;
  const { payload } = await requireUser();
  const { docs } = await payload.find({ collection: "pedidos", where: { cliente: { equals: id } }, sort: "-numero", depth: 1, pagination: false });
  return { cliente, pedidos: docs.map(pedidoCard) };
}

export async function getLancamentos() {
  const { payload } = await requireUser();
  const { docs } = await payload.find({ collection: "lancamentos", sort: "-vencimento", depth: 1, pagination: false });
  return docs.map(lancamentoLinha);
}

/** O que a busca (⌘K) procura: produtos, pedidos e clientes. */
export async function getIndiceBusca(): Promise<BuscaItem[]> {
  const { payload } = await requireUser();
  const [produtos, pedidos, clientes] = await Promise.all([
    payload.find({ collection: "produtos", depth: 1, pagination: false, select: { nome: true, madeira: true, situacao: true } }),
    payload.find({ collection: "pedidos", depth: 1, pagination: false, select: { numero: true, titulo: true, cliente: true, etapa: true } }),
    payload.find({ collection: "clientes", depth: 0, pagination: false, select: { nome: true, cidade: true, whatsapp: true } }),
  ]);
  return [
    ...produtos.docs.map((p) => ({ kind: "produto" as const, id: p.id, title: p.nome, context: nomeDe(p.madeira) })),
    ...pedidos.docs.map((p) => ({
      kind: "pedido" as const,
      id: p.id,
      title: `#${String(p.numero).padStart(4, "0")} ${p.titulo || nomeDe(p.cliente)}`.trim(),
      context: nomeDe(p.cliente),
      status: p.etapa,
    })),
    ...clientes.docs.map((c) => ({ kind: "cliente" as const, id: c.id, title: c.nome, context: [c.cidade, c.whatsapp].filter(Boolean).join(" · ") })),
  ];
}

/** Um produto no formato do formulário do painel (ids nas relações, endereços das fotos ao lado). */
export function produtoParaForm(p: Produto) {
  const m = p.medidas ?? {};
  const galeria = (p.galeria ?? []).filter((g): g is Midia => typeof g === "object" && g !== null);
  return {
    id: p.id,
    nome: p.nome,
    categoria: idDe(p.categoria),
    madeira: idDe(p.madeira),
    outrasMadeiras: (p.outrasMadeiras ?? []).map(idDe).filter((x): x is number => x !== null),
    tecnica: p.tecnica,
    genero: p.genero,
    acabamento: p.acabamento ?? null,
    chamada: p.chamada ?? "",
    descricao: p.descricao ?? "",
    cuidados: p.cuidados ?? "",
    preco: p.preco ?? null,
    precoPromocional: p.precoPromocional ?? null,
    sobConsulta: Boolean(p.sobConsulta),
    situacao: p.situacao,
    quantidade: p.quantidade ?? null,
    prazoDias: p.prazoDias ?? null,
    medidas: { largura: m.largura ?? null, altura: m.altura ?? null, profundidade: m.profundidade ?? null, diametro: m.diametro ?? null, peso: m.peso ?? null },
    foto: idDe(p.foto),
    galeria: galeria.map((g) => g.id),
    destaque: Boolean(p.destaque),
    ordemDestaque: p.ordemDestaque ?? null,
    fundoDestaque: idDe(p.fundoDestaque),
    noKit: p.noKit ?? true,
    publicado: Boolean(p.publicado),
    fotoUrl: url(p.foto),
    fundoUrl: url(p.fundoDestaque),
    galeriaUrls: galeria.map((g) => ({ id: g.id, url: g.url ?? "" })),
  };
}
