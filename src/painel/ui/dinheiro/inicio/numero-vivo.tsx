"use client";

import { useLayoutEffect, useRef } from "react";
import { formatarReais, formatarResumido } from "@/painel/dinheiro/lib/formato";

/**
 * O número reage ao lançamento (tela inicial, item 8). Cada valor guarda o último que mostrou, na memória e no
 * sessionStorage da aba: depois de salvar no Painel, ou ao voltar de outra tela onde se lançou, ele passa do valor
 * antigo ao novo em cerca de 400 ms, com requestAnimationFrame. A animação escreve num elemento por cima do número
 * (o do React fica invisível enquanto isso), antes de a tela ser pintada, para o valor novo não piscar antes.
 * Com prefers-reduced-motion, o número só troca; o selo com a diferença aparece do mesmo jeito.
 */

const DURACAO = 400;
const TEMPO_DO_SELO = 4000;
const FORMATOS = { reais: formatarReais, resumido: formatarResumido };

function ler(chave: string): string | null {
  try {
    return sessionStorage.getItem(`plani:vivo:${chave}`);
  } catch {
    return null;
  }
}

function gravar(chave: string, valor: string) {
  try {
    sessionStorage.setItem(`plani:vivo:${chave}`, valor);
  } catch {
    // Sem armazenamento (aba privada, bloqueio): a animação só acontece com a tela aberta.
  }
}

const semMovimento = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** "−R$ 87,50" ou "+R$ 87,50". */
const diferencaEmReais = (d: number) => (d > 0 ? `+${formatarReais(d)}` : formatarReais(d));

export function NumeroVivo({
  chave,
  valor,
  formato = "reais",
  selo,
  anuncio,
}: {
  chave: string;
  valor: number;
  formato?: keyof typeof FORMATOS;
  /** Classes do selo com a diferença; sem elas, não há selo. Ele é posicionado pelo bloco de fora. */
  selo?: string;
  /** Começo do aviso ao leitor de tela ("Livre para gastar hoje"); sem ele, a mudança não é anunciada. */
  anuncio?: string;
}) {
  const real = useRef<HTMLSpanElement>(null);
  const animado = useRef<HTMLSpanElement>(null);
  const seloRef = useRef<HTMLSpanElement>(null);
  const aviso = useRef<HTMLSpanElement>(null);
  const ultimo = useRef<number | undefined>(undefined);

  useLayoutEffect(() => {
    const guardado = ler(chave);
    const antes = ultimo.current ?? (guardado === null ? undefined : Number(guardado));
    ultimo.current = valor;
    gravar(chave, String(valor));
    if (antes === undefined || Number.isNaN(antes) || antes === valor) return;

    const elReal = real.current;
    const elAnimado = animado.current;
    const elSelo = seloRef.current;
    const elAviso = aviso.current;
    const formatar = FORMATOS[formato];
    let quadro = 0;
    let terminou = false;
    const timers: ReturnType<typeof setTimeout>[] = [];

    if (elSelo) {
      elSelo.textContent = diferencaEmReais(valor - antes);
      elSelo.dataset.visivel = "";
      timers.push(setTimeout(() => delete elSelo.dataset.visivel, TEMPO_DO_SELO));
    }
    // Um pouco depois, para a região já existir quando o texto chega (ao voltar de outra tela, ela acabou de nascer).
    if (elAviso && anuncio) {
      timers.push(setTimeout(() => (elAviso.textContent = `${anuncio}: ${formatarReais(valor)}, ${diferencaEmReais(valor - antes)}.`), 150));
    }

    if (elReal && elAnimado && !semMovimento()) {
      elReal.style.visibility = "hidden";
      elAnimado.textContent = formatar(antes);
      const inicio = performance.now();
      const passo = (agora: number) => {
        const t = Math.min(1, (agora - inicio) / DURACAO);
        if (t < 1) {
          const suave = 1 - (1 - t) ** 3;
          elAnimado.textContent = formatar(Math.round(antes + (valor - antes) * suave));
          quadro = requestAnimationFrame(passo);
        } else {
          terminou = true;
          elAnimado.textContent = "";
          elReal.style.visibility = "";
        }
      };
      quadro = requestAnimationFrame(passo);
    } else terminou = true;

    return () => {
      cancelAnimationFrame(quadro);
      timers.forEach(clearTimeout);
      if (elReal) elReal.style.visibility = "";
      if (elAnimado) elAnimado.textContent = "";
      if (elSelo) delete elSelo.dataset.visivel;
      // Interrompida no meio (outra mudança, ou o React montando duas vezes em desenvolvimento): a próxima
      // animação recomeça do valor antigo.
      if (!terminou) ultimo.current = antes;
    };
  }, [chave, valor, formato, anuncio]);

  return (
    <>
      <span className="relative inline-block whitespace-nowrap">
        <span ref={real}>{FORMATOS[formato](valor)}</span>
        <span ref={animado} aria-hidden className="absolute inset-y-0 left-0" />
      </span>
      {selo ? (
        <span
          ref={seloRef}
          aria-hidden
          className={`pointer-events-none opacity-0 transition-opacity duration-200 data-visivel:opacity-100 motion-reduce:transition-none ${selo}`}
        />
      ) : null}
      {anuncio ? <span ref={aviso} aria-live="polite" className="sr-only" /> : null}
    </>
  );
}

type Posicao = { top?: string; bottom?: string; height: string };

/**
 * Barra dos próximos meses que muda junto com o número: guarda a posição anterior e, se ela mudou, desliza da antiga
 * para a nova por transição de CSS (ou só troca, com prefers-reduced-motion).
 */
export function BarraViva({ chave, className, posicao }: { chave: string; className: string; posicao: Posicao }) {
  const barra = useRef<HTMLSpanElement>(null);
  const ultima = useRef<Posicao | undefined>(undefined);
  const atual = JSON.stringify(posicao);

  useLayoutEffect(() => {
    const nova = JSON.parse(atual) as Posicao;
    let antes = ultima.current;
    if (!antes) {
      try {
        antes = JSON.parse(ler(chave) ?? "null") ?? undefined;
      } catch {
        antes = undefined;
      }
    }
    ultima.current = nova;
    gravar(chave, atual);
    const el = barra.current;
    // Só anima se a barra continua do mesmo lado do zero (as duas pela base ou as duas pelo topo).
    if (!el || !antes || JSON.stringify(antes) === atual || Boolean(antes.top) !== Boolean(nova.top) || semMovimento()) return;

    el.style.transition = "none";
    Object.assign(el.style, { top: antes.top ?? "", bottom: antes.bottom ?? "", height: antes.height });
    void el.getBoundingClientRect();
    el.style.transition = `height ${DURACAO}ms cubic-bezier(0.33, 1, 0.68, 1), top ${DURACAO}ms cubic-bezier(0.33, 1, 0.68, 1), bottom ${DURACAO}ms cubic-bezier(0.33, 1, 0.68, 1)`;
    Object.assign(el.style, { top: nova.top ?? "", bottom: nova.bottom ?? "", height: nova.height });
    const fim = setTimeout(() => (el.style.transition = ""), DURACAO + 50);
    return () => {
      clearTimeout(fim);
      el.style.transition = "";
    };
  }, [chave, atual]);

  return <span ref={barra} className={className} style={posicao} />;
}
