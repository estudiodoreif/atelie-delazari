// Os formatos que o servidor entrega às telas do painel (src/painel/dados.ts).

import type { EtapaPedido, Situacao, TipoLancamento } from "@/painel/opcoes";

/** O que espera em cada lugar: os números da barra lateral e das abas. */
export type SidebarSummary = {
  pedidosAtrasados: number;
  pedidosAbertos: number;
  novosContatos: number;
  esgotados: number;
  aReceberAtrasado: number;
};

export type Opcao = { id: number; nome: string };

export type ProdutoLinha = {
  id: number;
  nome: string;
  foto: string;
  categoria: string;
  madeira: string;
  preco: number | null;
  situacao: Situacao;
  quantidade: number | null;
  publicado: boolean;
  destaque: boolean;
  atualizado: string;
};

export type ItemPedido = {
  produto: number | null;
  descricao: string;
  madeira: number | null;
  quantidade: number;
  precoUnitario: number;
  personalizacao: string;
};

export type PedidoCard = {
  id: number;
  numero: number;
  titulo: string;
  cliente: Opcao | null;
  etapa: EtapaPedido;
  canal: string | null;
  prazo: string | null;
  total: number;
  sinal: number;
  itens: ItemPedido[];
  resumo: string;
  posicao: number;
};

export type PedidoCompleto = PedidoCard & {
  desconto: number;
  frete: number;
  formaPagamento: string | null;
  sinalPagoEm: string | null;
  entrega: string | null;
  rastreio: string;
  entregueEm: string | null;
  notas: string;
};

export type ClienteLinha = {
  id: number;
  nome: string;
  whatsapp: string;
  email: string;
  cidade: string;
  uf: string;
  origem: string | null;
  notas: string;
  ativo: boolean;
  pedidos: number;
  gasto: number;
};

export type LancamentoLinha = {
  id: number;
  tipo: TipoLancamento;
  descricao: string;
  categoria: string;
  valor: number;
  vencimento: string;
  pagoEm: string | null;
  forma: string | null;
  pedido: { id: number; numero: number } | null;
  cliente: Opcao | null;
};

export type BuscaItem = { kind: "produto" | "pedido" | "cliente"; id: number; title: string; context?: string; status?: string };
