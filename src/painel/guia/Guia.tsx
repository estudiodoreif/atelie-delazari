"use client";

import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Icon from "@/painel/ui/Icon";
import { BOTAO_CHEIO, BOTAO_VAZIO, Modal } from "@/painel/ui/Modal";
import { PAINEL } from "@/painel/painel.config";
import { marcarDica, recomecarGuia, salvarGuia } from "./acoes";
import { ABRIR_GUIA, BOAS_VINDAS, dicaDe, type Dica, type Guia as EstadoGuia, type PedidoDoGuia } from "./conteudo";

/**
 * O guia do painel (12/12/2026). No primeiro acesso, as boas-vindas em modais; depois, na primeira visita a cada
 * tela, uma dica curta que acende as partes da tela, uma por vez. Tudo se pode pular e rever pelo ⌘K. O que a
 * pessoa já viu fica no usuário (campo "guia"), para não repetir em outro aparelho.
 */
export default function Guia({ inicial }: { inicial: EstadoGuia }) {
  const pathname = usePathname();
  const router = useRouter();
  const [guia, setGuia] = useState(inicial);
  const [boasVindas, setBoasVindas] = useState(!inicial.boasVindas);
  const [dica, setDica] = useState<Dica | null>(null);

  // A dica da tela, na primeira visita (e só depois das boas-vindas). Um respiro para a tela desenhar.
  useEffect(() => {
    if (boasVindas) return;
    const d = dicaDe(pathname);
    if (!d || guia.dicas?.[d.chave]) return;
    const espera = setTimeout(() => setDica(d), 700);
    return () => clearTimeout(espera);
  }, [pathname, boasVindas, guia.dicas]);

  // Pedido pelo endereço (a área "Sua conta" leva a uma tela com ?guia=dica ou ?guia=boas-vindas).
  useEffect(() => {
    const url = new URL(window.location.href);
    const pedido = url.searchParams.get("guia");
    if (!pedido) return;
    url.searchParams.delete("guia");
    window.history.replaceState(null, "", url.pathname + url.search + url.hash);
    if (pedido === "boas-vindas") setBoasVindas(true);
    if (pedido === "dica") {
      const d = dicaDe(pathname);
      if (d) setTimeout(() => setDica(d), 700);
    }
  }, [pathname]);

  // Pedidos de fora: ⌘K, o Hoje.
  useEffect(() => {
    function ouvir(e: Event) {
      const p = (e as CustomEvent<PedidoDoGuia>).detail;
      if (p.tipo === "boas-vindas") setBoasVindas(true);
      if (p.tipo === "recomecar") {
        setDica(null);
        recomecarGuia()
          .then((novo) => {
            setGuia(novo);
            setBoasVindas(true);
          })
          .catch(() => undefined);
      }
      if (p.tipo === "dica") {
        const d = dicaDe(window.location.pathname);
        if (d) setDica(d);
      }
    }
    window.addEventListener(ABRIR_GUIA, ouvir);
    return () => window.removeEventListener(ABRIR_GUIA, ouvir);
  }, []);

  const terminarBoasVindas = useCallback(
    (irParaPassos: boolean) => {
      setBoasVindas(false);
      const dia = new Date().toISOString().slice(0, 10);
      setGuia((g) => ({ ...g, boasVindas: dia }));
      salvarGuia({ boasVindas: dia }).catch(() => undefined);
      if (irParaPassos && window.location.pathname !== PAINEL.base) router.push(PAINEL.base);
    },
    [router],
  );

  const terminarDica = useCallback(() => {
    if (!dica) return;
    const chave = dica.chave;
    setDica(null);
    setGuia((g) => ({ ...g, dicas: { ...g.dicas, [chave]: new Date().toISOString().slice(0, 10) } }));
    marcarDica(chave).catch(() => undefined);
  }, [dica]);

  return (
    <>
      <BoasVindas aberto={boasVindas} aoTerminar={terminarBoasVindas} />
      {dica ? <Holofote key={dica.chave} dica={dica} aoTerminar={terminarDica} /> : null}
    </>
  );
}

/** As boas-vindas: uma sequência curta de cartões, com os pontinhos de progresso e "Pular". */
function BoasVindas({ aberto, aoTerminar }: { aberto: boolean; aoTerminar: (irParaPassos: boolean) => void }) {
  const [i, setI] = useState(0);
  useEffect(() => {
    if (aberto) setI(0);
  }, [aberto]);
  const slide = BOAS_VINDAS[i];
  const ultimo = i === BOAS_VINDAS.length - 1;

  return (
    <Modal aberto={aberto} aoFechar={() => aoTerminar(false)} fecharFora={false} rotulo="Boas-vindas ao painel" largura="max-w-[480px]">
      <div className="flex flex-col items-center px-1 pt-2 text-center">
        <span className="mb-5 flex size-16 items-center justify-center rounded-[18px] bg-[var(--panel)]">
          {slide.icone === "logo" ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={PAINEL.marca.logo} alt="" className="size-9 object-contain [[data-theme=dark]_&]:invert" />
          ) : (
            <Icon name={slide.icone} className="size-7" />
          )}
        </span>
        <h2 className="serif text-[30px] leading-[1.05]" aria-live="polite">
          {slide.titulo}
        </h2>
        <p className="mt-3 max-w-[38ch] text-[14.5px] leading-relaxed text-[var(--ink-soft)]">{slide.texto}</p>
        <div className="mt-6 flex gap-1.5" aria-label={`Parte ${i + 1} de ${BOAS_VINDAS.length}`}>
          {BOAS_VINDAS.map((s, n) => (
            <span key={s.titulo} className={`h-1.5 rounded-full transition-all ${n === i ? "w-5 bg-[var(--foreground)]" : "w-1.5 bg-[var(--pill-hover)]"}`} />
          ))}
        </div>
      </div>
      <div className="mt-6 flex items-center gap-2">
        {i > 0 ? (
          <button type="button" className={BOTAO_VAZIO} onClick={() => setI(i - 1)}>
            Voltar
          </button>
        ) : (
          <button type="button" className={BOTAO_VAZIO} onClick={() => aoTerminar(false)}>
            Pular
          </button>
        )}
        <button type="button" className={`${BOTAO_CHEIO} ml-auto`} onClick={() => (ultimo ? aoTerminar(true) : setI(i + 1))} autoFocus>
          {ultimo ? "Ver os primeiros passos" : "Continuar"}
          <Icon name="arrow_forward" className="size-4" />
        </button>
      </div>
    </Modal>
  );
}

type Caixa = { top: number; left: number; width: number; height: number };

/** A primeira peça visível com o data-tour pedido (no celular, algumas ficam escondidas). */
function alvoVisivel(nome?: string): HTMLElement | null {
  if (!nome) return null;
  const todos = [...document.querySelectorAll<HTMLElement>(`[data-tour="${nome}"]`)];
  return todos.find((el) => {
    const r = el.getBoundingClientRect();
    return r.width > 0 && r.height > 0 && getComputedStyle(el).visibility !== "hidden";
  }) ?? null;
}

/**
 * A dica de uma tela: escurece tudo menos a peça da vez, com um balão ao lado dela. Sem a peça, o balão fica no
 * meio. Esc ou "Pular" encerram; as setas do teclado andam.
 */
function Holofote({ dica, aoTerminar }: { dica: Dica; aoTerminar: () => void }) {
  const [i, setI] = useState(0);
  const [caixa, setCaixa] = useState<Caixa | null>(null);
  const [tela, setTela] = useState({ w: 0, h: 0 });
  const balao = useRef<HTMLDivElement>(null);
  const [alturaBalao, setAlturaBalao] = useState(180);
  const passo = dica.passos[i];
  const ultimo = i === dica.passos.length - 1;

  const medir = useCallback(() => {
    setTela({ w: window.innerWidth, h: window.innerHeight });
    const el = alvoVisivel(passo.alvo);
    if (!el) return setCaixa(null);
    const r = el.getBoundingClientRect();
    setCaixa({ top: r.top, left: r.left, width: r.width, height: r.height });
  }, [passo.alvo]);

  // Traz a peça para a vista e mede de novo quando a tela rola ou muda de tamanho.
  useLayoutEffect(() => {
    const el = alvoVisivel(passo.alvo);
    el?.scrollIntoView({ block: "center", behavior: "smooth" });
    medir();
    const t = setTimeout(medir, 350);
    window.addEventListener("resize", medir);
    window.addEventListener("scroll", medir, true);
    return () => {
      clearTimeout(t);
      window.removeEventListener("resize", medir);
      window.removeEventListener("scroll", medir, true);
    };
  }, [passo.alvo, medir]);

  useLayoutEffect(() => {
    if (balao.current) setAlturaBalao(balao.current.offsetHeight);
    balao.current?.focus();
  }, [i]);

  useEffect(() => {
    function tecla(e: KeyboardEvent) {
      if (e.key === "Escape") aoTerminar();
      if (e.key === "ArrowRight") (ultimo ? aoTerminar() : setI((n) => n + 1));
      if (e.key === "ArrowLeft") setI((n) => Math.max(0, n - 1));
    }
    window.addEventListener("keydown", tecla);
    return () => window.removeEventListener("keydown", tecla);
  }, [ultimo, aoTerminar]);

  if (typeof document === "undefined") return null;

  const folga = 6;
  const largura = Math.min(340, tela.w - 32);
  const celular = tela.w < 640;
  let posicao: React.CSSProperties;
  if (!caixa || celular) {
    // Sem peça, no meio; no celular, sempre embaixo, longe do dedo que rola.
    posicao = caixa && celular ? { left: 16, right: 16, bottom: 16 } : { left: "50%", top: "50%", transform: "translate(-50%, -50%)", width: largura };
    if (celular && caixa && caixa.top + caixa.height > tela.h - alturaBalao - 32) posicao = { left: 16, right: 16, top: 16 };
  } else {
    const abaixo = caixa.top + caixa.height + folga + 12;
    const cabeAbaixo = abaixo + alturaBalao < tela.h - 12;
    const top = cabeAbaixo ? abaixo : Math.max(12, caixa.top - folga - 12 - alturaBalao);
    const left = Math.min(Math.max(12, caixa.left), tela.w - largura - 12);
    posicao = { top, left, width: largura };
  }

  return createPortal(
    <div className="fixed inset-0 z-[80]" aria-hidden={false}>
      {/* O escuro, com o recorte na peça da vez. */}
      {caixa ? (
        <div
          className="pointer-events-none fixed rounded-[12px] transition-all duration-300"
          style={{
            top: caixa.top - folga,
            left: caixa.left - folga,
            width: caixa.width + folga * 2,
            height: caixa.height + folga * 2,
            boxShadow: "0 0 0 9999px rgba(20,19,17,0.5), 0 0 0 2px var(--accent)",
          }}
        />
      ) : (
        <div className="fixed inset-0 bg-[rgba(20,19,17,0.5)]" />
      )}
      <div
        ref={balao}
        role="dialog"
        aria-modal="true"
        aria-labelledby="holofote-titulo"
        tabIndex={-1}
        className="fixed rounded-[14px] border border-[var(--line)] bg-[var(--raised)] p-4 text-[var(--foreground)] shadow-[0_18px_48px_rgba(0,0,0,0.25)] outline-none transition-[top,left] duration-300"
        style={posicao}
      >
        <p className="text-[11.5px] font-medium uppercase tracking-[0.06em] text-[var(--ink-faint)]">
          Dica · {i + 1} de {dica.passos.length}
        </p>
        <h2 id="holofote-titulo" className="serif mt-1 text-[22px] leading-tight">
          {passo.titulo}
        </h2>
        <p className="mt-1.5 text-[14px] leading-relaxed text-[var(--ink-soft)]">{passo.texto}</p>
        <div className="mt-4 flex items-center gap-2">
          <button type="button" className={BOTAO_VAZIO} onClick={aoTerminar}>
            {ultimo ? "Fechar" : "Pular"}
          </button>
          {i > 0 ? (
            <button type="button" className={`${BOTAO_VAZIO} ml-auto`} onClick={() => setI(i - 1)}>
              Voltar
            </button>
          ) : null}
          <button type="button" className={`${BOTAO_CHEIO} ${i > 0 ? "" : "ml-auto"}`} onClick={() => (ultimo ? aoTerminar() : setI(i + 1))}>
            {ultimo ? "Entendi" : "Próxima"}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
