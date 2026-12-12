"use client";

import { Fragment, useId, useState } from "react";
import { formatarReais, formatarResumido } from "@/painel/dinheiro/lib/formato";

/** Um ponto do gráfico: `rotulo` é o que aparece em cima ao apontar ("3 de dezembro"); `eixo`, embaixo ("dez"). */
export type PontoDoGrafico = { chave: string; rotulo: string; eixo: string; valor: number; base: number };

const L = 1000;
const A = 300;

/** O intervalo do eixo: perto dos valores (para o rendimento aparecer), mas do zero quando os valores vão até perto dele. */
function dominio(pontos: PontoDoGrafico[]) {
  const todos = pontos.flatMap((p) => [p.valor, p.base]);
  let lo = Math.min(...todos);
  let hi = Math.max(...todos, 1);
  if (lo < hi * 0.35) lo = 0;
  const folga = (hi - lo || hi || 1) * 0.08;
  hi += folga;
  if (lo > 0) lo = Math.max(0, lo - folga);
  return { lo, hi };
}

/**
 * O gráfico de linha dos Investimentos (03/12/2026, no lugar do de área mês a mês, que com poucos meses virava uma
 * rampa e um degrau): a linha cheia é o valor; a tracejada, `rotuloBase` (o que foi aplicado). A distância entre as
 * duas é o que rendeu. O eixo começa perto dos valores, com três linhas de referência. Apontar, tocar ou usar as
 * setas mostra cada ponto. Usa a cor do texto: funciona no bloco escuro e no claro.
 */
export function GraficoDeLinha({
  pontos,
  rotuloBase = "aplicado",
  descricao,
  className = "",
}: {
  pontos: PontoDoGrafico[];
  rotuloBase?: string;
  /** Uma frase para o leitor de tela, quando os pontos são muitos para uma tabela. */
  descricao?: string;
  className?: string;
}) {
  const [foco, setFoco] = useState<number | null>(null);
  const id = useId();
  if (pontos.length < 2) return null;
  const n = pontos.length;
  const indice = foco === null ? n - 1 : Math.min(foco, n - 1);
  const ponto = pontos[indice];
  const { lo, hi } = dominio(pontos);
  const x = (i: number) => (i / (n - 1)) * L;
  const y = (v: number) => A - ((v - lo) / (hi - lo)) * A;
  const linha = (campo: "valor" | "base") => pontos.map((p, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(p[campo]).toFixed(1)}`).join(" ");
  const area = `${linha("valor")} L${L},${A} L0,${A} Z`;
  const referencias = [lo, (lo + hi) / 2, hi].map((v) => ({ v, topo: (y(v) / A) * 100 }));
  const quantos = Math.min(n, 5);
  const marcas = [...new Set(Array.from({ length: quantos }, (_, k) => Math.round((k * (n - 1)) / Math.max(1, quantos - 1))))];
  const rendeu = ponto.valor - ponto.base;

  const apontar = (clientX: number, alvo: HTMLElement) => {
    const r = alvo.getBoundingClientRect();
    setFoco(Math.round(Math.min(1, Math.max(0, (clientX - r.left) / r.width)) * (n - 1)));
  };

  return (
    <div className={`flex min-w-0 flex-col ${className}`}>
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5 text-sm" aria-live="polite">
        <span className="opacity-70">{ponto.rotulo}</span>
        <span className="text-right">
          <span className="numero font-semibold">{formatarReais(ponto.valor)}</span>
          <span className="ml-2 text-xs opacity-60">
            {rotuloBase} <span className="numero">{formatarReais(ponto.base)}</span>
            {rendeu ? (
              <>
                {" · "}
                <span className="numero">
                  {rendeu > 0 ? "+" : ""}
                  {formatarReais(rendeu)}
                </span>
              </>
            ) : null}
          </span>
        </span>
      </div>
      <div className="relative mt-3 min-h-40 flex-1">
        {referencias.map((r, i) => (
          <Fragment key={i}>
            <span aria-hidden className="absolute right-12 left-0 border-t border-dashed border-current opacity-15" style={{ top: `${r.topo}%` }} />
            <span aria-hidden className="numero absolute right-0 w-11 -translate-y-1/2 text-right text-[0.625rem] leading-none opacity-60" style={{ top: `${r.topo}%` }}>
              {formatarResumido(Math.round(r.v))}
            </span>
          </Fragment>
        ))}
        <div className="absolute inset-y-0 right-12 left-0">
          <svg viewBox={`0 0 ${L} ${A}`} preserveAspectRatio="none" aria-hidden className="absolute inset-0 size-full overflow-visible">
            <defs>
              <linearGradient id={`${id}-area`} x1="0" x2="0" y1="0" y2="1">
                <stop offset="0" stopColor="currentColor" stopOpacity="0.22" />
                <stop offset="1" stopColor="currentColor" stopOpacity="0" />
              </linearGradient>
            </defs>
            <path d={area} fill={`url(#${id}-area)`} />
            <path d={linha("base")} fill="none" stroke="currentColor" strokeOpacity="0.45" strokeWidth="1.5" strokeDasharray="4 5" vectorEffect="non-scaling-stroke" />
            <path d={linha("valor")} fill="none" stroke="currentColor" strokeWidth="2.25" strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
            {foco !== null ? <line x1={x(indice)} x2={x(indice)} y1={0} y2={A} stroke="currentColor" strokeOpacity="0.25" vectorEffect="non-scaling-stroke" /> : null}
          </svg>
          {/* O ponto fica fora do SVG esticado, para continuar redondo. */}
          <span
            aria-hidden
            className="absolute size-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-current ring-4 ring-current/20"
            style={{ left: `${(x(indice) / L) * 100}%`, top: `${(y(ponto.valor) / A) * 100}%` }}
          />
          <div
            role="slider"
            tabIndex={0}
            aria-label="Ponto do gráfico"
            aria-valuemin={0}
            aria-valuemax={n - 1}
            aria-valuenow={indice}
            aria-valuetext={`${ponto.rotulo}: ${formatarReais(ponto.valor)}`}
            className="absolute inset-0 cursor-crosshair touch-pan-y rounded-lg focus-visible:outline-2 focus-visible:outline-offset-4"
            onPointerMove={(e) => apontar(e.clientX, e.currentTarget)}
            onPointerDown={(e) => apontar(e.clientX, e.currentTarget)}
            onPointerLeave={(e) => e.pointerType === "mouse" && setFoco(null)}
            onKeyDown={(e) => {
              const passo = e.shiftKey ? 7 : 1;
              if (e.key === "ArrowLeft") setFoco(Math.max(0, indice - passo));
              else if (e.key === "ArrowRight") setFoco(Math.min(n - 1, indice + passo));
              else if (e.key === "Home") setFoco(0);
              else if (e.key === "End") setFoco(n - 1);
              else return;
              e.preventDefault();
            }}
          />
        </div>
      </div>
      <div aria-hidden className="relative mt-2 mr-12 h-4 text-[0.6875rem] opacity-60">
        {/* No celular, só o começo, o meio e o fim: cinco rótulos não cabem lado a lado. */}
        {marcas.map((i, k) => (
          <span
            key={pontos[i].chave}
            className={`absolute top-0 whitespace-nowrap ${k === 0 ? "" : k === marcas.length - 1 ? "-translate-x-full" : "-translate-x-1/2"} ${marcas.length === 5 && k % 2 ? "max-sm:hidden" : ""}`}
            style={{ left: `${(x(i) / L) * 100}%` }}
          >
            {pontos[i].eixo}
          </span>
        ))}
      </div>
      {descricao ? (
        <p className="sr-only">{descricao}</p>
      ) : (
        <div className="sr-only">
          <table>
            <thead>
              <tr>
                <th scope="col">Quando</th>
                <th scope="col">Valor</th>
                <th scope="col">{rotuloBase}</th>
              </tr>
            </thead>
            <tbody>
              {pontos.map((p) => (
                <tr key={p.chave}>
                  <th scope="row">{p.rotulo}</th>
                  <td>{formatarReais(p.valor)}</td>
                  <td>{formatarReais(p.base)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

/** Uma linha pequena do valor, para o Início. */
export function MiniLinha({ valores, className = "" }: { valores: number[]; className?: string }) {
  const id = useId();
  if (valores.length < 2) return null;
  const maior = Math.max(1, ...valores);
  const menor = Math.min(...valores);
  const faixa = Math.max(1, maior - menor);
  const pontos = valores.map((v, i) => `${((i / (valores.length - 1)) * 100).toFixed(1)},${(30 - ((v - menor) / faixa) * 26 - 2).toFixed(1)}`);
  return (
    <svg viewBox="0 0 100 30" preserveAspectRatio="none" aria-hidden className={`overflow-visible ${className}`}>
      <defs>
        <linearGradient id={`${id}-mini`} x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor="currentColor" stopOpacity="0.2" />
          <stop offset="1" stopColor="currentColor" stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={`M${pontos.join(" L")} L100,30 L0,30 Z`} fill={`url(#${id}-mini)`} />
      <path d={`M${pontos.join(" L")}`} fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}
