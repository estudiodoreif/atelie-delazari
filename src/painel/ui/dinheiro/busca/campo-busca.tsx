"use client";

import { Search, X } from "@/painel/ui/dinheiro/simbolos";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";

/** Tempo sem digitar antes de buscar: a lista acompanha a digitação sem uma busca a cada letra. */
const ESPERA_MS = 220;

/**
 * Campo de busca (S3) que busca enquanto a pessoa digita: na barra lateral do computador e no topo de /buscar no
 * celular. De outra tela, a primeira pausa na digitação abre /buscar; ali, cada pausa troca a consulta no endereço
 * (replace, sem encher o histórico) e a lista se refaz. Fora de /buscar, o campo volta vazio.
 */
export function CampoBusca({ lugar }: { lugar: "barra" | "pagina" }) {
  const router = useRouter();
  const caminho = usePathname();
  const params = useSearchParams();
  const naBusca = caminho === "/painel/dinheiro/buscar";
  const [texto, setTexto] = useState(naBusca ? (params.get("q") ?? "") : "");
  const [caminhoAnterior, setCaminhoAnterior] = useState(caminho);
  const [buscando, iniciar] = useTransition();
  const espera = useRef<number | undefined>(undefined);
  const campo = useRef<HTMLInputElement>(null);

  // Saiu da busca: o campo esvazia (ajuste durante a renderização, sem efeito).
  if (caminhoAnterior !== caminho) {
    setCaminhoAnterior(caminho);
    if (!naBusca) setTexto("");
  }

  // No computador, quem chega à busca por um link (o "Buscar" do Início) já pode digitar na barra lateral.
  useEffect(() => {
    if (lugar === "barra" && naBusca && !campo.current?.value && matchMedia("(min-width: 768px)").matches) campo.current?.focus();
  }, [lugar, naBusca]);

  useEffect(() => () => window.clearTimeout(espera.current), []);

  function buscar(valor: string, agora = false) {
    window.clearTimeout(espera.current);
    const consulta = valor.trim();
    const destino = consulta ? `/painel/dinheiro/buscar?q=${encodeURIComponent(consulta)}` : "/painel/dinheiro/buscar";
    const ir = () =>
      iniciar(() => {
        if (window.location.pathname === "/painel/dinheiro/buscar") router.replace(destino, { scroll: false });
        else router.push(destino);
      });
    if (agora) ir();
    else espera.current = window.setTimeout(ir, ESPERA_MS);
  }

  const id = lugar === "barra" ? "busca-barra" : "busca";
  return (
    <form
      role="search"
      aria-busy={buscando || undefined}
      onSubmit={(e) => {
        e.preventDefault();
        buscar(texto, true);
      }}
      className={lugar === "barra" ? "mt-3" : ""}
    >
      <label htmlFor={id} className="sr-only">
        Buscar lançamentos
      </label>
      <span className="relative block">
        <Search aria-hidden className={`pointer-events-none absolute top-1/2 -translate-y-1/2 text-cinza ${lugar === "barra" ? "left-3.5 size-4" : "left-4.5 size-5"}`} />
        <input
          ref={campo}
          id={id}
          type="search"
          value={texto}
          onChange={(e) => {
            setTexto(e.target.value);
            buscar(e.target.value);
          }}
          onKeyDown={(e) => {
            if (e.key === "Escape" && texto) {
              e.preventDefault();
              setTexto("");
              buscar("", true);
            }
          }}
          autoFocus={lugar === "pagina"}
          autoComplete="off"
          enterKeyHint="search"
          placeholder={lugar === "barra" ? "Buscar" : "mercado, ipva, 87,50"}
          aria-describedby={lugar === "barra" ? "busca-barra-dica" : undefined}
          className={`block w-full rounded-full bg-papel text-tinta outline-none placeholder:text-cinza [&::-webkit-search-cancel-button]:hidden ${
            lugar === "barra"
              ? "min-h-11 border border-linha pr-9 pl-9 text-sm hover:border-campo focus:border-verde"
              : "min-h-13 pr-11 pl-11 text-base shadow-cartao ring-1 ring-linha focus:ring-2 focus:ring-verde"
          }`}
        />
        {lugar === "barra" ? (
          <span id="busca-barra-dica" className="sr-only">
            Os resultados aparecem enquanto você digita. Atalho: tecla barra.
          </span>
        ) : null}
        {texto ? (
          <button
            type="button"
            onClick={() => {
              setTexto("");
              buscar("", true);
              campo.current?.focus();
            }}
            aria-label="Limpar a busca"
            className="absolute top-1/2 right-2 grid size-9 -translate-y-1/2 place-items-center rounded-full text-cinza hover:bg-nevoa hover:text-tinta"
          >
            <X aria-hidden className="size-4" />
          </button>
        ) : lugar === "barra" ? (
          <kbd aria-hidden className="pointer-events-none absolute top-1/2 right-2 grid size-7 -translate-y-1/2 place-items-center rounded-full bg-nevoa text-xs text-cinza">
            /
          </kbd>
        ) : null}
      </span>
    </form>
  );
}
