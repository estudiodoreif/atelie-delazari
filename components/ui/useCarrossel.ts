"use client";

import { useCallback, useEffect, useRef, useState } from "react";

/**
 * Carrossel horizontal sobre scroll nativo (swipe continua funcionando no
 * touch). Duas decisões importantes:
 *
 * 1. As setas andam **um card por vez**, e não uma "página" inteira.
 * 2. Todo destino é a posição exata de início de um card. Rolar de
 *    `clientWidth` em `clientWidth` parecia certo, mas os gaps entre os cards
 *    fazem a soma não fechar: a partir da segunda página o trilho parava em
 *    cima da borda do card anterior, e sobrava uma tirinha dela na margem
 *    esquerda — era o "border cortando".
 */
export function useCarrossel<T extends HTMLElement = HTMLDivElement>() {
  const trilhoRef = useRef<T>(null);

  /** Início de cada card, em px, dentro do conteúdo rolável. */
  const inicios = useRef<number[]>([]);
  /** Quantos cards cabem de uma vez — define o tamanho da "página" dos pontos. */
  const porPagina = useRef(1);

  const [paginas, setPaginas] = useState(1);
  const [pagina, setPagina] = useState(0);
  const [noInicio, setNoInicio] = useState(true);
  const [noFim, setNoFim] = useState(false);

  const sincronizar = useCallback(() => {
    const el = trilhoRef.current;
    if (!el) return;

    const max = Math.max(0, el.scrollWidth - el.clientWidth);
    const atual = el.scrollLeft;

    setNoInicio(atual <= 1);
    setNoFim(atual >= max - 1);
    // O ponto ativo acompanha a fração percorrida, e não `scrollLeft /
    // clientWidth`: assim o último ponto acende exatamente no fim do trilho.
    setPagina(
      max <= 0 ? 0 : Math.round((atual / max) * (Math.max(1, paginas) - 1)),
    );
  }, [paginas]);

  const medir = useCallback(() => {
    const el = trilhoRef.current;
    if (!el) return;

    const base = el.getBoundingClientRect().left - el.scrollLeft;
    const cards = Array.from(el.children) as HTMLElement[];
    inicios.current = cards.map((c) =>
      Math.round(c.getBoundingClientRect().left - base),
    );

    const passo =
      inicios.current.length > 1
        ? inicios.current[1] - inicios.current[0]
        : el.clientWidth;
    porPagina.current = Math.max(1, Math.round(el.clientWidth / (passo || 1)));
    setPaginas(Math.max(1, Math.ceil(cards.length / porPagina.current)));
  }, []);

  useEffect(() => {
    const el = trilhoRef.current;
    if (!el) return;
    medir();
    sincronizar();
    const ro = new ResizeObserver(() => {
      medir();
      sincronizar();
    });
    ro.observe(el);
    return () => ro.disconnect();
    // `sincronizar` muda junto com `paginas`, e remedir a cada troca dela
    // seria trabalho repetido — o ResizeObserver já cobre o que importa.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [medir]);

  const rolarAte = (destino: number) => {
    const el = trilhoRef.current;
    if (!el) return;
    const max = Math.max(0, el.scrollWidth - el.clientWidth);
    el.scrollTo({ left: Math.min(Math.max(0, destino), max), behavior: "smooth" });
  };

  /** Anda um card para frente (`1`) ou para trás (`-1`). */
  const andar = (direcao: 1 | -1) => {
    const el = trilhoRef.current;
    if (!el) return;
    const atual = el.scrollLeft;
    const pos = inicios.current;

    if (direcao === 1) {
      const proximo = pos.find((p) => p > atual + 1);
      rolarAte(proximo ?? el.scrollWidth);
    } else {
      const anteriores = pos.filter((p) => p < atual - 1);
      rolarAte(anteriores.length ? anteriores[anteriores.length - 1] : 0);
    }
  };

  /** Salta para a página `i` dos pontos (bloco de cards visíveis). */
  const irParaPagina = (i: number) => {
    const pos = inicios.current;
    rolarAte(pos[i * porPagina.current] ?? 0);
  };

  return {
    trilhoRef,
    aoRolar: sincronizar,
    andar,
    irParaPagina,
    paginas,
    pagina,
    noInicio,
    noFim,
  };
}
