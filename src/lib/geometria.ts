import type { CSSProperties } from "react";
import type { Enquadramento } from "@/lib/loja";

/**
 * Geometria das fotos das categorias, vinda do Figma (card base de 316x532), em `cqw` (1cqw = 1% da
 * largura do card) para escalar junto com ele. Uma função só, usada pelo site e pela prévia do painel.
 *
 * O card é mais baixo que no protótipo, então tudo é reduzido por `AJUSTE`: sem isso a foto ficaria
 * grande demais para a janela e o produto apareceria cortado.
 */
export const AJUSTE = 0.72;

/** Sem enquadramento, a foto ocupa o card inteiro. */
const CHEIO: Enquadramento["foto"] = { w: 100 / AJUSTE, h: 168 / AJUSTE, x: 0, y: 0 };

export function caixa(e: Enquadramento | null): CSSProperties {
  const { w, h, x, y } = e?.foto ?? CHEIO;
  return {
    width: `${w * AJUSTE}cqw`,
    height: `${h * AJUSTE}cqw`,
    left: `calc(50% + ${x * AJUSTE}cqw)`,
    top: `calc(50% + ${y * AJUSTE}cqw)`,
  };
}

export function interna(g: NonNullable<Enquadramento["giro"]>): CSSProperties {
  return {
    width: `${g.w * AJUSTE}cqw`,
    height: `${g.h * AJUSTE}cqw`,
    transform: g.transform,
  };
}
