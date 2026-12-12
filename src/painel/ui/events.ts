// Eventos de janela entre partes do painel que não dividem estado: uma tela salvou algo (os números da
// barra lateral se atualizam).

export const STUDIO_CHANGED = "painel:mudou";

export const emitChange = () => window.dispatchEvent(new Event(STUDIO_CHANGED));
