import Link from "next/link";
import { botaoDaSituacao, rotuloDaSituacao, whatsappPeca, type LojaVitrine, type ProdutoVitrine } from "@/lib/loja";
import type { Situacao } from "@/painel/opcoes";

const PONTO: Record<Situacao, number> = { pronta: 0, encomenda: 1, esgotado: 2 };

/** Indicador de estoque: 3 pontos, o aceso diz a situação (pronta entrega, sob encomenda, esgotado). */
export function PontosEstoque({ situacao }: { situacao: Situacao }) {
  const aceso = PONTO[situacao];
  return (
    <div className="flex items-center gap-2" role="img" aria-label={rotuloDaSituacao(situacao)} title={rotuloDaSituacao(situacao)}>
      {[0, 1, 2].map((i) => (
        <svg key={i} width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden>
          {i === aceso && <circle cx="8" cy="8" r="7.75" stroke="black" strokeWidth="0.5" />}
          <circle cx="8" cy="8" r="3.33333" fill="black" fillOpacity={i === aceso ? 1 : 0.2} />
        </svg>
      ))}
    </div>
  );
}

/** Endereço da página de uma peça. */
export const enderecoDaPeca = (p: { slug: string }) => `/catalogo/${p.slug}`;

/**
 * O card de uma peça, o mesmo na home (carrossel) e no catálogo (grade). A foto e o nome levam à página da
 * peça; o botão, ao WhatsApp com a mensagem da situação.
 */
export default function CardProduto({
  produto,
  loja,
  numero,
  className = "",
}: {
  produto: ProdutoVitrine;
  loja: LojaVitrine;
  numero?: number;
  className?: string;
}) {
  const href = enderecoDaPeca(produto);
  return (
    <article
      className={`group relative flex h-[460px] flex-col justify-between overflow-clip rounded-xl border border-[#eaeaea] bg-white px-6 py-4 transition-[transform,border-color] duration-500 hover:-translate-y-1.5 hover:border-black/25 ${className}`}
    >
      <div className="flex w-full items-center justify-between">
        <p className="font-condensed-light text-[32px] leading-[54.092px] tracking-[2px] text-black">
          {numero != null ? String(numero).padStart(2, "0") : ""}
        </p>
        <PontosEstoque situacao={produto.situacao} />
      </div>

      {/* Caixa própria para a foto (absoluta dentro dela): sem isso, em tela estreita a foto ficava com 0 px e
          o lazy loading nunca disparava. */}
      <Link href={href} className="relative block min-h-0 w-full flex-1" aria-label={`Ver ${produto.nome}`} tabIndex={-1}>
        <img
          src={produto.foto}
          alt={produto.nome}
          loading="lazy"
          decoding="async"
          className="absolute inset-0 size-full object-contain py-2 transition-transform duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-105"
        />
      </Link>

      <div className="flex w-full flex-col gap-4">
        <div className="flex w-full items-end justify-between gap-3">
          <div className="flex min-w-0 flex-col gap-1.5">
            <Link href={href} className="font-condensed text-2xl uppercase leading-8 text-black hover:underline hover:underline-offset-4">
              {produto.nome}
            </Link>
            <p className="font-condensed-light text-base text-black/40">{produto.chamada}</p>
          </div>
          <p className="shrink-0 whitespace-nowrap font-condensed text-[28px] text-black">{produto.preco}</p>
        </div>

        <a
          href={whatsappPeca(loja, produto)}
          target="_blank"
          rel="noopener noreferrer"
          className="btn flex items-center justify-center rounded-full bg-black px-4 py-2.5 font-condensed text-lg text-white hover:opacity-80"
        >
          {botaoDaSituacao(produto.situacao)}
        </a>
      </div>
    </article>
  );
}

/**
 * O card da grade do catálogo e das peças relacionadas (15/12/2026): mais limpo que o da home. A foto num fundo
 * claro (a segunda foto aparece ao passar o mouse), nome, linha e preço; o card inteiro leva à página da peça,
 * onde fica o botão do WhatsApp.
 */
export function CardCatalogo({ produto, className = "" }: { produto: ProdutoVitrine; className?: string }) {
  const selo = produto.situacao === "pronta" ? null : rotuloDaSituacao(produto.situacao);
  return (
    <article className={`group ${className}`}>
      <Link href={enderecoDaPeca(produto)} className="flex flex-col gap-3 md:gap-4">
        <div className="relative aspect-[4/5] w-full overflow-hidden rounded-xl bg-[#f3f3f1]">
          <img
            src={produto.foto}
            alt={produto.nome}
            loading="lazy"
            decoding="async"
            className={`absolute inset-0 size-full object-contain p-5 transition-[transform,opacity] duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] md:p-8 group-hover:scale-105 ${
              produto.fotoExtra ? "group-hover:opacity-0" : ""
            }`}
          />
          {produto.fotoExtra ? (
            <img
              src={produto.fotoExtra}
              alt=""
              loading="lazy"
              decoding="async"
              className="absolute inset-0 size-full object-contain p-5 opacity-0 transition-opacity duration-700 md:p-8 group-hover:opacity-100"
            />
          ) : null}
          {selo ? (
            <span className="absolute top-3 left-3 rounded-full bg-white px-3 py-1 font-condensed-light text-xs tracking-[1px] text-black md:text-sm">
              {selo.toUpperCase()}
            </span>
          ) : null}
        </div>
        <div className="flex flex-col gap-1 md:flex-row md:items-start md:justify-between md:gap-4">
          <div className="flex min-w-0 flex-col gap-0.5">
            <h3 className="font-condensed text-lg uppercase leading-tight text-black md:text-xl">{produto.nome}</h3>
            <p className="font-condensed-light text-sm leading-snug text-black/40 md:text-base">{produto.chamada}</p>
          </div>
          <p className="shrink-0 whitespace-nowrap font-condensed text-lg text-black md:text-xl">{produto.preco}</p>
        </div>
      </Link>
    </article>
  );
}
