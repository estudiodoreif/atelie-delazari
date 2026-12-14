"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { CardCatalogo } from "./CardProduto";
import { whatsappLink, type CategoriaVitrine, type LojaVitrine, type MadeiraVitrine, type ProdutoVitrine } from "@/lib/loja";
import { SITUACOES, type Situacao } from "@/painel/opcoes";

const ORDENS = [
  { value: "", label: "Ordem do ateliê" },
  { value: "menor-preco", label: "Menor preço" },
  { value: "maior-preco", label: "Maior preço" },
  { value: "nome", label: "Nome (A–Z)" },
] as const;

type Filtros = { categoria: string; madeira: number | null; situacao: Situacao | "" };
type Opcao = { chave: string; rotulo: string; total: number; ativo: boolean; amostra?: string | null; aoClicar: () => void };

/** Um grupo do filtro: o título e as opções em lista, com o total de peças ao lado. */
function Grupo({ titulo, opcoes }: { titulo: string; opcoes: Opcao[] }) {
  if (!opcoes.length) return null;
  return (
    <fieldset className="flex flex-col gap-1">
      <legend className="mb-3 font-condensed text-base tracking-[1.5px] text-black">{titulo}</legend>
      {opcoes.map((o) => (
        <button
          key={o.chave}
          type="button"
          aria-pressed={o.ativo}
          onClick={o.aoClicar}
          disabled={!o.total && !o.ativo}
          className={`group/op flex items-center gap-3 py-1.5 text-left font-condensed-light text-lg transition-colors disabled:cursor-default disabled:opacity-30 ${
            o.ativo ? "text-black" : "text-black/55 hover:text-black"
          }`}
        >
          {o.amostra !== undefined ? (
            <span
              aria-hidden
              className={`size-4 shrink-0 rounded-full border ${o.ativo ? "border-black ring-2 ring-black ring-offset-2" : "border-black/10"}`}
              style={{ background: o.amostra ?? "#c8925a" }}
            />
          ) : (
            <span aria-hidden className={`flex size-4 shrink-0 items-center justify-center rounded-full border ${o.ativo ? "border-black" : "border-black/25 group-hover/op:border-black/60"}`}>
              {o.ativo ? <span className="size-2 rounded-full bg-black" /> : null}
            </span>
          )}
          <span className="flex-1">{o.rotulo}</span>
          <span className="text-base text-black/35">{o.total}</span>
        </button>
      ))}
    </fieldset>
  );
}

/**
 * O catálogo (15/12/2026): os filtros numa coluna lateral fixa (no celular, numa gaveta) e a grade limpa ao lado.
 * Categoria, madeira (a da foto ou "também faço em") e disponibilidade se combinam; tudo fica no endereço, então
 * voltar, recarregar e compartilhar mantêm a busca. O número ao lado de cada opção já conta os outros filtros.
 */
export default function CatalogoCompleto({
  produtos,
  categorias,
  madeiras,
  loja,
}: {
  produtos: ProdutoVitrine[];
  categorias: CategoriaVitrine[];
  madeiras: MadeiraVitrine[];
  loja: LojaVitrine;
}) {
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const [gaveta, setGaveta] = useState(false);

  const filtros: Filtros = {
    categoria: params.get("categoria") ?? "",
    madeira: Number(params.get("madeira")) || null,
    situacao: (params.get("situacao") ?? "") as Situacao | "",
  };
  const ordem = params.get("ordem") ?? "";

  const mudar = (chave: string, valor: string | number | null) => {
    const novo = new URLSearchParams(params.toString());
    if (valor === null || valor === "") novo.delete(chave);
    else novo.set(chave, String(valor));
    const busca = novo.toString();
    router.replace(busca ? `${pathname}?${busca}` : pathname, { scroll: false });
  };
  const limpar = () => router.replace(ordem ? `${pathname}?ordem=${ordem}` : pathname, { scroll: false });

  // Gaveta aberta: a página de trás não rola e o Esc fecha.
  useEffect(() => {
    if (!gaveta) return;
    const html = document.documentElement;
    html.style.overflow = "hidden";
    const tecla = (e: KeyboardEvent) => e.key === "Escape" && setGaveta(false);
    window.addEventListener("keydown", tecla);
    return () => {
      html.style.overflow = "";
      window.removeEventListener("keydown", tecla);
    };
  }, [gaveta]);

  const passa = (p: ProdutoVitrine, f: Filtros) =>
    (!f.categoria || p.categoria === f.categoria) && (!f.madeira || p.madeiras.includes(f.madeira)) && (!f.situacao || p.situacao === f.situacao);
  /** Quantas peças aparecem se este filtro mudar para `valor`, com os outros como estão. */
  const contar = (mudanca: Partial<Filtros>) => produtos.filter((p) => passa(p, { ...filtros, ...mudanca })).length;

  const lista = useMemo(() => {
    const filtrados = produtos.filter((p) => passa(p, filtros));
    const preco = (p: ProdutoVitrine, sentido: 1 | -1) => (p.precoCentavos == null ? Infinity : sentido * p.precoCentavos);
    if (ordem === "menor-preco") return [...filtrados].sort((a, b) => preco(a, 1) - preco(b, 1));
    if (ordem === "maior-preco") return [...filtrados].sort((a, b) => preco(a, -1) - preco(b, -1));
    if (ordem === "nome") return [...filtrados].sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));
    return filtrados;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [produtos, filtros.categoria, filtros.madeira, filtros.situacao, ordem]);

  const grupos = (
    <div className="flex flex-col gap-9">
      <Grupo
        titulo="CATEGORIA"
        opcoes={[
          { chave: "todas", rotulo: "Todas as peças", total: contar({ categoria: "" }), ativo: !filtros.categoria, aoClicar: () => mudar("categoria", null) },
          ...categorias
            .map((c) => ({
              chave: c.slug,
              rotulo: c.nome,
              total: contar({ categoria: c.slug }),
              ativo: filtros.categoria === c.slug,
              aoClicar: () => mudar("categoria", filtros.categoria === c.slug ? null : c.slug),
            }))
            .filter((o) => o.ativo || produtos.some((p) => p.categoria === o.chave)),
        ]}
      />
      {madeiras.length > 1 ? (
        <Grupo
          titulo="MADEIRA"
          opcoes={madeiras.map((m) => ({
            chave: String(m.id),
            rotulo: m.nome,
            amostra: m.tom,
            total: contar({ madeira: m.id }),
            ativo: filtros.madeira === m.id,
            aoClicar: () => mudar("madeira", filtros.madeira === m.id ? null : m.id),
          }))}
        />
      ) : null}
      <Grupo
        titulo="DISPONIBILIDADE"
        opcoes={SITUACOES.map((s) => ({
          chave: s.value,
          rotulo: s.label,
          total: contar({ situacao: s.value }),
          ativo: filtros.situacao === s.value,
          aoClicar: () => mudar("situacao", filtros.situacao === s.value ? null : s.value),
        }))}
      />
    </div>
  );

  const ativos = [
    filtros.categoria && { chave: "categoria", rotulo: categorias.find((c) => c.slug === filtros.categoria)?.nome ?? filtros.categoria },
    filtros.madeira && { chave: "madeira", rotulo: madeiras.find((m) => m.id === filtros.madeira)?.nome ?? "Madeira" },
    filtros.situacao && { chave: "situacao", rotulo: SITUACOES.find((s) => s.value === filtros.situacao)?.label ?? "" },
  ].filter(Boolean) as { chave: string; rotulo: string }[];

  const total = `${lista.length} ${lista.length === 1 ? "PEÇA" : "PEÇAS"}`;

  return (
    <div className="grid gap-8 lg:grid-cols-[220px_minmax(0,1fr)] lg:gap-14 xl:grid-cols-[250px_minmax(0,1fr)] xl:gap-20">
      {/* Desktop: a coluna dos filtros acompanha a rolagem (abaixo da navbar). */}
      <aside aria-label="Filtros" className="hidden lg:block">
        <div className="sticky top-28 flex max-h-[calc(100vh-8rem)] flex-col gap-9 overflow-y-auto pb-6 [scrollbar-width:none]">
          {grupos}
          {ativos.length ? (
            <button type="button" onClick={limpar} className="self-start font-condensed-light text-lg tracking-[1px] text-black underline underline-offset-4 hover:opacity-60">
              LIMPAR FILTROS
            </button>
          ) : null}
        </div>
      </aside>

      <div className="flex min-w-0 flex-col gap-6 md:gap-8">
        <div className="flex flex-col gap-4">
          <div className="flex items-center justify-between gap-4">
            <button
              type="button"
              onClick={() => setGaveta(true)}
              className="btn flex items-center gap-2 rounded-full border border-black px-5 py-2 font-condensed text-base text-black lg:hidden"
            >
              <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden fill="none" stroke="currentColor">
                <path d="M2 4h12M4 8h8M6 12h4" />
              </svg>
              FILTRAR{ativos.length ? ` (${ativos.length})` : ""}
            </button>
            <p className="hidden font-condensed-light text-lg tracking-[1px] text-black/50 lg:block" aria-live="polite">
              {total}
            </p>
            <label className="relative flex items-center gap-2 font-condensed-light text-base tracking-[1px] text-black/50 md:text-lg">
              <span className="hidden sm:inline">ORDENAR:</span>
              <select
                value={ordem}
                onChange={(e) => mudar("ordem", e.target.value || null)}
                aria-label="Ordenar"
                className="appearance-none bg-transparent pr-5 font-condensed-light text-base text-black outline-none md:text-lg"
              >
                {ORDENS.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </select>
              <svg width="10" height="10" viewBox="0 0 12 12" aria-hidden className="pointer-events-none absolute right-0">
                <path d="M2 4l4 4 4-4" fill="none" stroke="black" />
              </svg>
            </label>
          </div>

          {ativos.length ? (
            <div className="flex flex-wrap items-center gap-2">
              {ativos.map((a) => (
                <button
                  key={a.chave}
                  type="button"
                  onClick={() => mudar(a.chave, null)}
                  className="flex items-center gap-2 rounded-full bg-[#f3f3f1] px-3.5 py-1 font-condensed-light text-base text-black transition-colors hover:bg-black hover:text-white"
                >
                  {a.rotulo}
                  <span aria-label="Tirar filtro">×</span>
                </button>
              ))}
              <p className="ml-1 font-condensed-light text-base tracking-[1px] text-black/50 lg:hidden">{total}</p>
            </div>
          ) : (
            <p className="font-condensed-light text-base tracking-[1px] text-black/50 lg:hidden">{total}</p>
          )}
        </div>

        {lista.length ? (
          <div className="grid grid-cols-2 gap-x-3 gap-y-8 md:gap-x-6 md:gap-y-12 xl:grid-cols-3">
            {lista.map((produto) => (
              <CardCatalogo key={produto.id} produto={produto} />
            ))}
          </div>
        ) : (
          <div className="flex flex-col items-center gap-5 rounded-xl bg-[#f3f3f1] px-6 py-16 text-center">
            <p className="font-condensed text-2xl uppercase text-black md:text-3xl">Nenhuma peça com esses filtros</p>
            <p className="max-w-[420px] font-condensed-light text-lg text-black/50">
              Muita coisa o ateliê faz sob encomenda. Conte o que você procura e a gente responde pelo WhatsApp.
            </p>
            <div className="flex flex-wrap justify-center gap-3">
              <button type="button" onClick={limpar} className="btn rounded-full border border-black px-6 py-2.5 font-condensed text-lg text-black hover:bg-black hover:text-white">
                VER TODAS AS PEÇAS
              </button>
              <a href={whatsappLink(loja)} target="_blank" rel="noopener noreferrer" className="btn rounded-full bg-black px-6 py-2.5 font-condensed text-lg text-white hover:opacity-80">
                PEDIR NO WHATSAPP
              </a>
            </div>
          </div>
        )}
      </div>

      {/* Celular: os filtros numa gaveta que sobe de baixo. */}
      <div className={`fixed inset-0 z-[60] lg:hidden ${gaveta ? "" : "pointer-events-none"}`} aria-hidden={!gaveta}>
        <div onClick={() => setGaveta(false)} className={`absolute inset-0 bg-black/40 transition-opacity duration-300 ${gaveta ? "opacity-100" : "opacity-0"}`} />
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Filtros"
          className={`absolute inset-x-0 bottom-0 flex max-h-[85vh] flex-col rounded-t-2xl bg-white transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
            gaveta ? "translate-y-0" : "translate-y-full"
          }`}
        >
          <div className="flex items-center justify-between border-b border-black/10 px-6 py-4">
            <p className="font-condensed text-xl text-black">FILTRAR</p>
            <button type="button" onClick={() => setGaveta(false)} aria-label="Fechar filtros" className="-mr-2 p-2 text-2xl leading-none text-black">
              ×
            </button>
          </div>
          <div className="overflow-y-auto px-6 py-6">{grupos}</div>
          <div className="flex gap-3 border-t border-black/10 px-6 py-4">
            <button type="button" onClick={limpar} className="btn flex-1 rounded-full border border-black px-4 py-3 font-condensed text-lg text-black">
              LIMPAR
            </button>
            <button type="button" onClick={() => setGaveta(false)} className="btn flex-[2] rounded-full bg-black px-4 py-3 font-condensed text-lg text-white">
              VER {total}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
