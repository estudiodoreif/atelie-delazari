"use client";

import { useCallback, useEffect, useState } from "react";
import { useAvisar } from "@/painel/ui/dinheiro/avisos";
import { usePainelLancar } from "@/painel/ui/dinheiro/lancar/contexto";
import { LancarPorFrase } from "@/painel/ui/dinheiro/lancar/lancar-por-frase";
import { Botao } from "@/painel/ui/dinheiro/ui";

/** Distância do fundo da janela até o topo do teclado (0 sem teclado), pelo visualViewport. */
function useAlturaDoTeclado(ativo: boolean): number {
  const [altura, setAltura] = useState(0);
  useEffect(() => {
    const vv = window.visualViewport;
    if (!ativo || !vv) return;
    const medir = () => setAltura(Math.max(0, window.innerHeight - vv.height - vv.offsetTop));
    medir();
    vv.addEventListener("resize", medir);
    vv.addEventListener("scroll", medir);
    return () => {
      vv.removeEventListener("resize", medir);
      vv.removeEventListener("scroll", medir);
      setAltura(0);
    };
  }, [ativo]);
  return altura;
}

/**
 * O campo de frase no Início (tela inicial, item 3), no celular e no computador. No celular não ganha foco sozinho
 * (quem abre só para olhar o número não quer o teclado); ao tocar, sobe e fica preso acima do teclado, com a prévia
 * embaixo e a página de trás travada, como a gaveta do Lançar. Ao salvar ou cancelar, tudo volta ao lugar.
 * O mesmo elemento muda de lugar (só as classes mudam), para o teclado não fechar.
 */
export function FraseDoInicio({ className = "" }: { className?: string }) {
  const { ambiente } = usePainelLancar();
  const avisar = useAvisar();
  const [subiu, setSubiu] = useState(false);
  const [chave, setChave] = useState(0);
  const teclado = useAlturaDoTeclado(subiu);

  const descer = useCallback((limpar: boolean) => {
    (document.activeElement as HTMLElement | null)?.blur();
    setSubiu(false);
    if (limpar) setChave((c) => c + 1);
  }, []);

  // Página de trás travada enquanto o campo está em cima.
  useEffect(() => {
    if (!subiu) return;
    const raiz = document.documentElement;
    const antes = raiz.style.overflow;
    raiz.style.overflow = "hidden";
    const tecla = (e: KeyboardEvent) => e.key === "Escape" && descer(true);
    window.addEventListener("keydown", tecla);
    return () => {
      raiz.style.overflow = antes;
      window.removeEventListener("keydown", tecla);
    };
  }, [subiu, descer]);

  return (
    <>
      {subiu ? <div aria-hidden className="fixed inset-0 z-40 bg-black/35 md:hidden" onClick={() => descer(true)} /> : null}
      <section
        aria-label="Lançar um gasto"
        data-tour="lancar-inicio"
        // O tour sai da frente enquanto o campo está preso acima do teclado.
        data-frase-aberta={subiu ? "" : undefined}
        onFocusCapture={(e) => {
          if ((e.target as HTMLElement).id === "inicio-frase" && window.matchMedia("(max-width: 767px)").matches) setSubiu(true);
        }}
        style={subiu ? { bottom: teclado } : undefined}
        className={
          subiu
            ? "fixed inset-x-0 z-50 max-h-[70dvh] overflow-y-auto border-t border-tinta bg-papel p-4 pb-[max(1rem,env(safe-area-inset-bottom))]"
            : // Um cartão como os quadros ao lado (03/12/2026): antes, solto na página, o campo ficava perdido.
              `superficie flex flex-col p-4 md:p-5 ${className}`
        }
      >
        <LancarPorFrase
          key={chave}
          id="inicio-frase"
          ambiente={ambiente}
          aoSalvar={(texto, acao) => {
            descer(false);
            avisar({ texto, acao });
          }}
          aoAbrirFormulario={() => descer(false)}
        />
        {subiu ? (
          <Botao type="button" variante="secundario" className="mt-2" onClick={() => descer(true)}>
            Cancelar
          </Botao>
        ) : null}
      </section>
    </>
  );
}
