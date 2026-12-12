"use client";

import { iconeDaCategoria, QuadradoIcone } from "@/painel/ui/dinheiro/icone";
import { Check, X } from "@/painel/ui/dinheiro/simbolos";
import Link from "next/link";
import { useState } from "react";
import { formatarNumero } from "@/painel/dinheiro/lib/formato";

export type GastoDaCategoria = {
  id: string;
  descricao: string;
  valor: number;
  realizado: boolean;
  /** Onde foi pago: cartão, débito ou conta fixa. */
  onde: string;
  categoria: string;
  parcela?: { numero: number; total: number };
};

export type CategoriaDoMes = { chave: string; nome: string; valor: number; cor: string; gastos: GastoDaCategoria[] };

/**
 * Gastos do mês por categoria em barras horizontais (tela inicial, item 7a): as 4 maiores e "Outros e sem categoria".
 * As barras medem em relação à maior e, desde 30/11/2026, levam a cor da categoria (antes eram pretas, com a cor só
 * num ponto). A cor é enfeite: o nome e o valor ao lado dizem tudo, então as cores claras da paleta não escondem
 * nada. Tocar numa categoria abre, logo abaixo, os gastos dela.
 */
export function CategoriasDoMes({ categorias, mes, hrefMes }: { categorias: CategoriaDoMes[]; mes: string; hrefMes: string }) {
  const [selecionada, setSelecionada] = useState<string | null>(null);
  const maior = Math.max(1, ...categorias.map((c) => c.valor));
  const aberta = categorias.find((c) => c.chave === selecionada);

  return (
    <div>
      {/* -mx-2: o texto alinha com o título, e o fundo de seleção sobra um pouco para os lados. */}
      <ul className="-mx-2 space-y-0.5">
        {categorias.map((c) => (
          <li key={c.chave}>
            <button
              type="button"
              aria-pressed={selecionada === c.chave}
              aria-controls="gastos-da-categoria"
              onClick={() => setSelecionada((s) => (s === c.chave ? null : c.chave))}
              className="block w-full rounded-2xl px-2 pt-2 pb-2.5 text-left hover:bg-nevoa aria-pressed:bg-verde-claro"
            >
              <span className="flex items-center gap-3 text-[0.9375rem]">
                <QuadradoIcone nome={iconeDaCategoria(c.nome)} />
                <span className={`min-w-0 flex-1 truncate ${selecionada === c.chave ? "font-semibold" : ""}`}>{c.nome}</span>
                <span className="numero shrink-0 font-semibold">{formatarNumero(c.valor)}</span>
              </span>
              <span aria-hidden className="mt-2 ml-[3.25rem] block h-1.5 overflow-hidden rounded-full bg-nevoa">
                <span className="block h-full rounded-full" style={{ width: `${Math.max(2, (c.valor / maior) * 100)}%`, background: c.cor }} />
              </span>
            </button>
          </li>
        ))}
      </ul>

      {aberta ? (
        <div id="gastos-da-categoria" className="mt-5 border-t border-linha pt-3" aria-live="polite">
          <div className="flex items-baseline justify-between gap-3">
            <h3 className="font-semibold">
              {aberta.nome} em {mes}
              <span className="ml-2 font-normal text-grafite">
                {aberta.gastos.length} {aberta.gastos.length === 1 ? "gasto" : "gastos"}
              </span>
            </h3>
            <button type="button" onClick={() => setSelecionada(null)} aria-label="Fechar a lista" className="grid size-9 shrink-0 place-items-center rounded-full hover:bg-nevoa">
              <X aria-hidden className="size-4" />
            </button>
          </div>
          <ul className="mt-1 divide-y divide-linha">
            {aberta.gastos.map((g) => (
              <li key={g.id} className="flex items-center gap-3 py-2.5">
                <div className="min-w-0 flex-1">
                  <p className="truncate">
                    {g.descricao}
                    {g.parcela ? <span className="ml-1.5 text-sm text-cinza">{`${g.parcela.numero}/${g.parcela.total}`}</span> : null}
                  </p>
                  <p className="truncate text-sm text-cinza">
                    {g.onde}
                    {aberta.chave === "outros" ? `, ${g.categoria}` : ""}
                  </p>
                </div>
                <span className="numero shrink-0 font-semibold">{formatarNumero(g.valor)}</span>
                <span className={`inline-flex w-[4.75rem] shrink-0 items-center justify-end gap-1 text-sm ${g.realizado ? "text-pago" : "text-grafite"}`}>
                  {g.realizado ? <Check aria-hidden className="size-3.5" strokeWidth={2.5} /> : null}
                  {g.realizado ? "paga" : "prevista"}
                </span>
              </li>
            ))}
          </ul>
          <Link href={hrefMes} className="mt-2 inline-block text-sm font-medium underline underline-offset-4">
            Abrir o mês
          </Link>
        </div>
      ) : null}
    </div>
  );
}
