"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useMemo } from "react";
import CardProduto from "./CardProduto";
import { whatsappLink, type CategoriaVitrine, type LojaVitrine, type MadeiraVitrine, type ProdutoVitrine } from "@/lib/loja";
import { SITUACOES, type Situacao } from "@/painel/opcoes";

const ORDENS = [
  { value: "", label: "Ordem do ateliê" },
  { value: "menor-preco", label: "Menor preço" },
  { value: "maior-preco", label: "Maior preço" },
  { value: "nome", label: "Nome (A–Z)" },
] as const;

const chip = (ativo: boolean) =>
  `shrink-0 rounded-full border px-4 py-1.5 font-condensed-light text-lg tracking-[1px] transition-colors ${
    ativo ? "border-black bg-black text-white" : "border-black/15 text-black hover:border-black"
  }`;

const seletor =
  "h-10 max-w-full appearance-none rounded-full border border-black/15 bg-white pl-4 pr-9 font-condensed-light text-base md:text-lg tracking-[1px] text-black outline-none transition-colors hover:border-black focus-visible:border-black";

/** Um select do filtro, com a seta desenhada (o select nativo some no appearance-none). */
function Seletor({ rotulo, valor, aoMudar, opcoes }: { rotulo: string; valor: string; aoMudar: (v: string) => void; opcoes: { value: string; label: string }[] }) {
  return (
    <label className="relative flex items-center">
      <span className="sr-only">{rotulo}</span>
      <select value={valor} onChange={(e) => aoMudar(e.target.value)} className={seletor}>
        {opcoes.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
      <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden className="pointer-events-none absolute right-4">
        <path d="M2 4l4 4 4-4" fill="none" stroke="black" />
      </svg>
    </label>
  );
}

/**
 * O catálogo com filtros (14/12/2026): categoria, madeira (a da foto ou "também faço em"), disponibilidade e
 * ordem. Tudo no endereço: voltar, recarregar e compartilhar mantêm a busca.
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

  const categoria = params.get("categoria") ?? "";
  const madeira = Number(params.get("madeira")) || null;
  const situacao = (params.get("situacao") ?? "") as Situacao | "";
  const ordem = params.get("ordem") ?? "";

  const mudar = (chave: string, valor: string | number | null) => {
    const novo = new URLSearchParams(params.toString());
    if (valor === null || valor === "") novo.delete(chave);
    else novo.set(chave, String(valor));
    const busca = novo.toString();
    router.replace(busca ? `${pathname}?${busca}` : pathname, { scroll: false });
  };

  // Contagem por categoria, já com os outros filtros aplicados: o número no botão é o que vai aparecer.
  const semCategoria = useMemo(
    () =>
      produtos.filter(
        (p) => (!madeira || p.madeiras.includes(madeira)) && (!situacao || p.situacao === situacao),
      ),
    [produtos, madeira, situacao],
  );

  const lista = useMemo(() => {
    const filtrados = semCategoria.filter((p) => !categoria || p.categoria === categoria);
    const preco = (p: ProdutoVitrine, sentido: 1 | -1) => (p.precoCentavos == null ? Infinity : sentido * p.precoCentavos);
    if (ordem === "menor-preco") return [...filtrados].sort((a, b) => preco(a, 1) - preco(b, 1));
    if (ordem === "maior-preco") return [...filtrados].sort((a, b) => preco(a, -1) - preco(b, -1));
    if (ordem === "nome") return [...filtrados].sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));
    return filtrados;
  }, [semCategoria, categoria, ordem]);

  const categoriasComPecas = categorias
    .map((c) => ({ ...c, total: semCategoria.filter((p) => p.categoria === c.slug).length }))
    .filter((c) => c.total > 0 || c.slug === categoria);
  const filtrando = Boolean(categoria || madeira || situacao || ordem);

  return (
    <div className="flex flex-col gap-8 md:gap-10">
      <div className="flex flex-col gap-4 border-b border-black/10 pb-6">
        {/* Categorias: rolam de lado no celular. */}
        <div
          role="group"
          aria-label="Categoria"
          className="-mx-6 flex gap-2 overflow-x-auto px-6 md:mx-0 md:flex-wrap md:px-0 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          <button type="button" aria-pressed={!categoria} onClick={() => mudar("categoria", null)} className={chip(!categoria)}>
            TODAS <span className="opacity-50">{semCategoria.length}</span>
          </button>
          {categoriasComPecas.map((c) => (
            <button key={c.id} type="button" aria-pressed={categoria === c.slug} onClick={() => mudar("categoria", categoria === c.slug ? null : c.slug)} className={chip(categoria === c.slug)}>
              {c.nome.toUpperCase()} <span className="opacity-50">{c.total}</span>
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2 md:gap-3">
          {madeiras.length > 1 ? (
            <Seletor
              rotulo="Madeira"
              valor={madeira ? String(madeira) : ""}
              aoMudar={(v) => mudar("madeira", v || null)}
              opcoes={[{ value: "", label: "Todas as madeiras" }, ...madeiras.map((m) => ({ value: String(m.id), label: m.nome }))]}
            />
          ) : null}
          <Seletor
            rotulo="Disponibilidade"
            valor={situacao}
            aoMudar={(v) => mudar("situacao", v || null)}
            opcoes={[{ value: "", label: "Qualquer disponibilidade" }, ...SITUACOES.map((s) => ({ value: s.value, label: s.label }))]}
          />
          <Seletor rotulo="Ordenar" valor={ordem} aoMudar={(v) => mudar("ordem", v || null)} opcoes={[...ORDENS]} />
          <p className="ml-auto font-condensed-light text-lg tracking-[1px] text-black/50" aria-live="polite">
            {lista.length} {lista.length === 1 ? "PEÇA" : "PEÇAS"}
            {filtrando ? (
              <button type="button" onClick={() => router.replace(pathname, { scroll: false })} className="ml-3 text-black underline underline-offset-4 hover:opacity-60">
                LIMPAR
              </button>
            ) : null}
          </p>
        </div>
      </div>

      {lista.length ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 md:gap-6 lg:grid-cols-3 lg:gap-8 2xl:grid-cols-4">
          {lista.map((produto) => (
            <CardProduto key={produto.id} produto={produto} loja={loja} />
          ))}
        </div>
      ) : (
        <div className="flex flex-col items-center gap-5 rounded-xl bg-[rgba(234,234,234,0.4)] px-6 py-16 text-center">
          <p className="font-condensed text-2xl uppercase text-black md:text-3xl">Nenhuma peça com esses filtros</p>
          <p className="max-w-[420px] font-condensed-light text-lg text-black/50">
            Muita coisa o ateliê faz sob encomenda. Conte o que você procura e a gente responde pelo WhatsApp.
          </p>
          <div className="flex flex-wrap justify-center gap-3">
            <button type="button" onClick={() => router.replace(pathname, { scroll: false })} className="btn rounded-full border border-black px-6 py-2.5 font-condensed text-lg text-black hover:bg-black hover:text-white">
              VER TODAS AS PEÇAS
            </button>
            <a href={whatsappLink(loja)} target="_blank" rel="noopener noreferrer" className="btn rounded-full bg-black px-6 py-2.5 font-condensed text-lg text-white hover:opacity-80">
              PEDIR NO WHATSAPP
            </a>
          </div>
        </div>
      )}
    </div>
  );
}
