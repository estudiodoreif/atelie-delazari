// Usados pelos layouts (no servidor, que os leem) e pelo Shell (no navegador, que os grava): um módulo
// comum, já que o que um arquivo "use client" exporta chega ao servidor só como referência.
export const SIDEBAR_COOKIE = "painel-sidebar";

// O tema do painel, claro por padrão; "dark" inverte. Fica em <html data-theme>.
export const THEME_COOKIE = "painel-tema";
export type Theme = "dark" | "light";
