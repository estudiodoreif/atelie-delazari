"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { marcarNavegacaoInterna } from "@/lib/preloader";

type Fase = "parada" | "cobrindo" | "coberta" | "revelando";

/** Duração do giro de cada lâmina e o atraso entre uma e a próxima, em ms. */
const GIRO = 520;
const ESCADA = 45;
const CURVA = "cubic-bezier(0.76, 0, 0.24, 1)";

/** Links que seguem sem a persiana: outra aba, download, só âncora, painel e API. */
function destinoDaPersiana(evento: MouseEvent): string | null {
  if (evento.defaultPrevented || evento.button !== 0 || evento.metaKey || evento.ctrlKey || evento.shiftKey || evento.altKey) return null;
  const link = (evento.target as Element | null)?.closest?.("a");
  if (!link || link.target === "_blank" || link.hasAttribute("download") || link.dataset.semTransicao != null) return null;
  const url = new URL(link.href, location.href);
  if (url.origin !== location.origin) return null;
  if (/^\/(painel|admin|api)(\/|$)/.test(url.pathname)) return null;
  // Mesma página (âncora, filtro): sem persiana.
  if (url.pathname === location.pathname) return null;
  return url.pathname + url.search + url.hash;
}

/**
 * A transição entre as páginas do site (15/12/2026): uma persiana. Lâminas verticais giram no próprio eixo e
 * fecham a tela; a página troca por trás; as lâminas giram de novo e abrem. Pega os cliques em links internos
 * (antes do <Link> do Next), então nenhum link precisa saber dela. Com "reduzir movimento", não entra.
 */
export default function TransicaoPersiana() {
  const router = useRouter();
  const pathname = usePathname();
  const [fase, setFase] = useState<Fase>("parada");
  const [laminas, setLaminas] = useState(8);
  const destino = useRef<string | null>(null);
  const relogios = useRef<number[]>([]);

  const depois = (ms: number, fn: () => void) => relogios.current.push(window.setTimeout(fn, ms));
  const total = GIRO + ESCADA * (laminas - 1);

  useEffect(() => {
    const medir = () => setLaminas(window.innerWidth < 768 ? 5 : window.innerWidth < 1280 ? 8 : 10);
    medir();
    window.addEventListener("resize", medir);
    const quieto = window.matchMedia("(prefers-reduced-motion: reduce)");
    const clique = (e: MouseEvent) => {
      if (quieto.matches) return;
      const para = destinoDaPersiana(e);
      if (!para) return;
      e.preventDefault();
      if (destino.current) return; // já trocando
      destino.current = para;
      router.prefetch(para);
      setFase("cobrindo");
    };
    // Captura: roda antes do onClick do <Link>, que vê o preventDefault e não navega sozinho.
    document.addEventListener("click", clique, true);
    const relogiosAtivos = relogios.current;
    return () => {
      window.removeEventListener("resize", medir);
      document.removeEventListener("click", clique, true);
      relogiosAtivos.forEach(clearTimeout);
    };
  }, [router]);

  // Fechou: troca a página. Se a página nova demorar, a persiana abre assim mesmo (rede de segurança).
  useEffect(() => {
    if (fase !== "cobrindo") return;
    depois(total, () => {
      setFase("coberta");
      if (destino.current) {
        marcarNavegacaoInterna();
        router.push(destino.current);
      }
      depois(5000, () => destino.current && setFase("revelando"));
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fase]);

  // A página nova chegou: um instante para pintar e abre.
  useEffect(() => {
    if (fase !== "coberta" || !destino.current) return;
    if (destino.current.split(/[?#]/)[0] !== pathname) return;
    depois(120, () => setFase("revelando"));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pathname, fase]);

  useEffect(() => {
    if (fase !== "revelando") return;
    depois(total + 30, () => {
      destino.current = null;
      setFase("parada");
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fase]);

  const ativa = fase !== "parada";
  const angulo = fase === "parada" ? 90 : fase === "revelando" ? -90 : 0;

  return (
    <div aria-hidden className={`fixed inset-0 z-[90] flex ${ativa ? "pointer-events-auto" : "pointer-events-none invisible"}`}>
      {Array.from({ length: laminas }, (_, i) => (
        <span
          key={i}
          className="h-full flex-1 bg-black [backface-visibility:hidden]"
          style={{
            // Cada lâmina tem a própria perspectiva: gira no eixo dela, como uma persiana.
            transform: `perspective(900px) rotateY(${angulo}deg)`,
            transition: fase === "parada" ? "none" : `transform ${GIRO}ms ${CURVA} ${i * ESCADA}ms`,
            // 1px a mais para não abrir fresta entre as lâminas.
            marginRight: -1,
          }}
        />
      ))}
      <img
        src="/images/logo-mark.svg"
        alt=""
        className="pointer-events-none absolute top-1/2 left-1/2 w-16 -translate-x-1/2 -translate-y-1/2 invert transition-opacity duration-200 md:w-20"
        style={{ opacity: fase === "coberta" ? 1 : 0 }}
      />
    </div>
  );
}
