"use client";

import { ChevronRight, Repeat } from "@/painel/ui/dinheiro/simbolos";
import Link from "next/link";
import { iconeDaCategoria, QuadradoIcone } from "@/painel/ui/dinheiro/icone";
import { usePainelLancar } from "@/painel/ui/dinheiro/lancar/contexto";
import type { Encontrado } from "@/painel/dinheiro/dados/busca";
import { formatarNumero, mesCurto } from "@/painel/dinheiro/lib/formato";

/** "Cartão C6", "Débito ou Pix", "Fixas", "Receita": onde o lançamento cai, nas palavras da tela do mês. */
export function ondeCai(e: Encontrado, cartoes: Record<string, string>): string {
  if (e.tipo === "receita") return "Receita";
  if (e.tipo === "pj") return "Recebimento do ateliê";
  if (e.forma === null && e.tipo === "repete") return "Receita";
  if (e.forma === "cartao") return `Cartão ${cartoes[e.cartaoId ?? ""] ?? ""}`.trim();
  return e.forma === "fixa" ? "Fixas" : "Débito ou Pix";
}

/**
 * Uma linha de "Últimas despesas" e da busca: descrição, quando e onde, e o valor. Tocar abre a edição no painel
 * Lançar; o que se repete abre o mês em que começou, onde cada ocorrência se edita (só este mês ou daí em diante).
 */
export function LinhaEncontrada({
  item,
  cartoes,
  categorias = {},
  mostrarMes = false,
}: {
  item: Encontrado;
  cartoes: Record<string, string>;
  /** Nome de cada categoria pelo id, para mostrar a do lançamento. */
  categorias?: Record<string, string>;
  mostrarMes?: boolean;
}) {
  const { abrir } = usePainelLancar();
  const quando = item.data ? `${item.data.slice(8, 10)}/${item.data.slice(5, 7)}` : mostrarMes ? mesCurto(item.mes) : undefined;
  const detalhes = [
    item.tipo === "repete" ? `todo mês desde ${mesCurto(item.mes)}${item.mesFim ? ` até ${mesCurto(item.mesFim)}` : ""}` : quando,
    ondeCai(item, cartoes),
    item.tipo === "parcelada" && item.parcelas
      ? item.primeiraParcela
        ? `parcelas ${item.primeiraParcela}/${item.parcelas} a ${item.parcelas}/${item.parcelas}`
        : `em ${item.parcelas}x`
      : undefined,
    item.categoriaId ? categorias[item.categoriaId] : undefined,
    item.estorno ? "estorno" : undefined,
  ].filter(Boolean);

  const nomeCategoria = item.categoriaId ? categorias[item.categoriaId] : undefined;
  const icone = item.tipo === "receita" || item.tipo === "pj" ? "salario" : iconeDaCategoria(nomeCategoria);
  const conteudo = (
    <>
      <QuadradoIcone nome={icone} />
      <span className="min-w-0 flex-1">
        <span className="block font-medium break-words">
          {item.edicao ? <span className="sr-only">Editar </span> : null}
          {item.descricao || (item.tipo === "receita" ? "Receita" : "Sem descrição")}
          {item.tipo === "repete" ? <Repeat aria-label="repete todo mês" className="ml-1.5 inline size-3.5 text-cinza" /> : null}
        </span>
        <span className="block text-[0.8125rem] text-cinza">{detalhes.join(" · ")}</span>
      </span>
      <span className="numero shrink-0 text-right font-semibold">{formatarNumero(item.valor)}</span>
    </>
  );

  return (
    <li>
      {item.edicao ? (
        <button
          type="button"
          onClick={() => abrir({ edicao: item.edicao })}
          className="flex min-h-14 w-full items-center gap-3 py-3 text-left"
        >
          {conteudo}
        </button>
      ) : (
        <Link href={`/painel/dinheiro/mes/${item.mes}`} className="flex min-h-14 items-center gap-3 py-3">
          {conteudo}
          <ChevronRight aria-hidden className="size-4 shrink-0 text-cinza" />
        </Link>
      )}
    </li>
  );
}
