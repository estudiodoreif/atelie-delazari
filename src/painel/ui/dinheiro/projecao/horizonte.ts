export const HORIZONTES = [3, 6, 12] as const;
export type Horizonte = (typeof HORIZONTES)[number];

export function lerHorizonte(valor: unknown, padrao: Horizonte = 6): Horizonte {
  const n = Number(valor);
  return (HORIZONTES as readonly number[]).includes(n) ? (n as Horizonte) : padrao;
}

/** Quantos meses anteriores ao atual aparecem quando a pessoa pede para vê-los. Por padrão ficam ocultos. */
export const MESES_ANTERIORES_MAXIMO = 12;

/**
 * Grupos abertos da visão geral, num cookie: o servidor já desenha a tela do jeito que a pessoa deixou. Por padrão,
 * tudo começa recolhido (só os totais de cada grupo, como a antiga visão Totais); a pessoa abre o que quiser ver.
 * Fica aqui, e não no componente do navegador, para a página do servidor ler o mesmo nome.
 */
export const COOKIE_ABERTAS = "abertas";
