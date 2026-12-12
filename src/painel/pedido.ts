import { hoje, somarDias } from "@/painel/formato";
import type { PedidoCompleto } from "@/painel/types";

/** Um pedido em branco: chegou agora pelo WhatsApp, prazo de 20 dias, retirada no ateliê. */
export const pedidoVazio = (): PedidoCompleto => ({
  id: 0,
  numero: 0,
  titulo: "",
  cliente: null,
  etapa: "novo",
  canal: "whatsapp",
  prazo: somarDias(hoje(), 20),
  total: 0,
  sinal: 0,
  itens: [],
  resumo: "",
  posicao: 0,
  desconto: 0,
  frete: 0,
  formaPagamento: "pix",
  sinalPagoEm: null,
  entrega: "retirada",
  rastreio: "",
  entregueEm: null,
  notas: "",
});
