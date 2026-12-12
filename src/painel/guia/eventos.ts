import { ABRIR_GUIA, type PedidoDoGuia } from "./conteudo";

/** Abre o guia de qualquer lugar: as boas-vindas, a dica da tela aberta, um primeiro passo, ou recomeça tudo. */
export function abrirGuia(pedido: PedidoDoGuia) {
  window.dispatchEvent(new CustomEvent<PedidoDoGuia>(ABRIR_GUIA, { detail: pedido }));
}
