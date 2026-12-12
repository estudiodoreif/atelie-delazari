"use client";

import { Tendencia } from "@/painel/ui/dinheiro/tendencia";
import { ChevronDown, ChevronsDownUp, ChevronsUpDown, TriangleAlert } from "@/painel/ui/dinheiro/simbolos";
import Link from "next/link";
import { useState } from "react";
import { formatarNumero } from "@/painel/dinheiro/lib/formato";

/** Meses abertos na lista do celular, num cookie: o servidor já desenha a lista do jeito que a pessoa deixou. */
export const COOKIE_MESES_ABERTOS = "meses-abertos";

export type MesDaLista = {
  mes: string;
  nome: string;
  ano: string;
  atual: boolean;
  entra: number;
  sai: number;
  saldoAnterior: number;
  saldoFinal: number;
  /** A composição do mês, na ordem da planilha. */
  grupos: { chave: string; rotulo: string; valor: number; ancora: string }[];
};

function salvarAbertos(abertos: Set<string>) {
  document.cookie = `${COOKIE_MESES_ABERTOS}=${encodeURIComponent([...abertos].join(","))}; path=/; max-age=31536000; samesite=lax`;
}

/**
 * Celular (T20): lista de meses em sanfona. Fechado, cada mês mostra entra, sai e o saldo final;
 * aberto, mostra de onde vem o saldo, grupo a grupo, com o traço duplo fechando a conta.
 */
export function ListaMesesCelular({ meses, inicial }: { meses: MesDaLista[]; inicial: string[] }) {
  const todos = meses.map((m) => m.mes);
  const [abertos, setAbertos] = useState(() => new Set(inicial.filter((m) => todos.includes(m))));

  function mudar(novos: Set<string>) {
    setAbertos(novos);
    salvarAbertos(novos);
  }
  function alternar(mes: string) {
    const novos = new Set(abertos);
    if (novos.has(mes)) novos.delete(mes);
    else novos.add(mes);
    mudar(novos);
  }

  const estilo = "inline-flex min-h-10 items-center gap-1.5 px-1 text-sm font-medium underline-offset-4 enabled:hover:underline disabled:text-cinza";

  return (
    <>
      <div className="flex justify-end gap-3 pt-2" role="group" aria-label="Meses da lista">
        <button type="button" className={estilo} disabled={abertos.size === 0} onClick={() => mudar(new Set())}>
          <ChevronsDownUp aria-hidden className="size-4" />
          Recolher tudo
        </button>
        <button type="button" className={estilo} disabled={todos.every((m) => abertos.has(m))} onClick={() => mudar(new Set(todos))}>
          <ChevronsUpDown aria-hidden className="size-4" />
          Abrir tudo
        </button>
      </div>
      <ol className="space-y-2.5">
        {meses.map((m) => {
          const aberto = abertos.has(m.mes);
          const negativo = m.saldoFinal < 0;
          return (
            <li key={m.mes} className={`rounded-cartao px-4 ${m.atual ? "mes-atual ring-[1.5px] ring-[var(--accent)]" : "bg-papel ring-1 ring-linha"}`}>
              <button
                type="button"
                onClick={() => alternar(m.mes)}
                aria-expanded={aberto}
                aria-controls={`mes-${m.mes}`}
                className="flex w-full items-center gap-3 py-4 text-left"
              >
                <div className="min-w-0 flex-1">
                  <p className="font-semibold">
                    {m.nome} <span className="font-normal text-cinza">{m.ano}</span>
                    {m.atual ? <span className="ml-2 inline-block whitespace-nowrap rounded-[6px] bg-[var(--accent)] px-2 py-0.5 align-[1px] text-xs font-semibold text-[var(--on-accent)]">este mês</span> : null}
                  </p>
                  <dl className="mt-1 grid text-[0.8125rem] text-cinza min-[400px]:flex min-[400px]:gap-x-3">
                    <div className="flex gap-1">
                      <dt>entra</dt>
                      <dd className="numero font-medium text-grafite">{formatarNumero(m.entra)}</dd>
                    </div>
                    <div className="flex gap-1">
                      <dt>sai</dt>
                      <dd className="numero font-medium text-grafite">{formatarNumero(m.sai)}</dd>
                    </div>
                  </dl>
                </div>
                <div className="text-right">
                  <p className="text-xs text-cinza">Saldo final</p>
                  <p className={`numero inline-flex items-center gap-1 text-lg font-semibold ${negativo ? "rounded-full bg-negativo px-2.5 text-white" : ""}`}>
                    {negativo ? <TriangleAlert aria-hidden className="size-4" /> : null}
                    <Tendencia atual={m.saldoFinal} anterior={m.saldoAnterior} className={negativo ? "text-papel!" : ""} />
                    {formatarNumero(m.saldoFinal)}
                    {negativo ? <span className="sr-only"> (negativo)</span> : null}
                  </p>
                </div>
                <ChevronDown aria-hidden className={`size-4 shrink-0 text-grafite transition-transform duration-150 ${aberto ? "" : "-rotate-90"}`} />
              </button>

              {aberto ? (
                <div id={`mes-${m.mes}`} className="pb-4">
                  <dl className="text-[0.9375rem]">
                    <Linha rotulo="Saldo anterior" valor={m.saldoAnterior} suave />
                    {m.grupos.map((g) => (
                      <Linha key={g.chave} rotulo={g.rotulo} valor={g.valor} href={`/painel/dinheiro/mes/${m.mes}#${g.ancora}`} />
                    ))}
                    <div className="traco-duplo mt-1 flex justify-between gap-3 pt-2 font-semibold">
                      <dt>Saldo final</dt>
                      <dd className={`numero ${negativo ? "text-negativo" : ""}`}>{formatarNumero(m.saldoFinal)}</dd>
                    </div>
                  </dl>
                  <Link
                    href={`/painel/dinheiro/mes/${m.mes}`}
                    className="mt-3 inline-flex min-h-10 items-center rounded-[10px] bg-papel px-4 text-sm font-semibold shadow-cartao hover:bg-nevoa"
                  >
                    Abrir {m.nome.toLowerCase()}
                  </Link>
                </div>
              ) : null}
            </li>
          );
        })}
      </ol>
    </>
  );
}

function Linha({ rotulo, valor, href, suave = false }: { rotulo: string; valor: number; href?: string; suave?: boolean }) {
  return (
    <div className={`flex justify-between gap-3 border-t border-linha py-1.5 first:border-t-0 ${suave ? "text-cinza" : ""}`}>
      <dt>{rotulo}</dt>
      <dd className="numero">
        {href ? (
          <Link href={href} className="hover:underline">
            {formatarNumero(valor)}
          </Link>
        ) : (
          formatarNumero(valor)
        )}
      </dd>
    </div>
  );
}
