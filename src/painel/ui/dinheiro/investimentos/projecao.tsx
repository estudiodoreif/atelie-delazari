"use client";

import { useState } from "react";
import type { Carteira } from "@/painel/dinheiro/dados/investimentos";
import { formatarReais, mesCurto, mesLongo } from "@/painel/dinheiro/lib/formato";
import { cdiAnualDoDiario, simularCrescimento, taxaMensal, type AporteDoMes } from "@/painel/dinheiro/motor/crescimento";
import { Cartao } from "../pagina";
import { CampoDinheiro, Segmentado, campoBase } from "../ui";
import { GraficoDeLinha, type PontoDoGrafico } from "./grafico";

/** O que a página manda para a simulação: os aportes planejados nos meses e quanto falta do mês atual. */
export type DadosDaSimulacao = {
  mesAtual: string;
  meses: number;
  aportes: AporteDoMes[];
  /** Existe a categoria Investimento (sem ela, só resgates planejados contam). */
  temCategoria: boolean;
  fracaoDoMesAtual: number;
};

// Contando o mês atual: "1 ano" vai até o mesmo mês do ano que vem.
type Horizonte = "13" | "25" | "61";
const HORIZONTES: { valor: Horizonte; rotulo: string }[] = [
  { valor: "13", rotulo: "1 ano" },
  { valor: "25", rotulo: "2 anos" },
  { valor: "61", rotulo: "5 anos" },
];

const pct = new Intl.NumberFormat("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const lerPct = (texto: string) => {
  const n = Number(texto.trim().replace("%", "").replace(",", "."));
  return Number.isFinite(n) && n >= 0 && n < 100 ? n / 100 : null;
};

/**
 * Daqui para frente (03/12/2026): quanto a carteira pode valer mês a mês, se os aportes planejados nos meses (as
 * despesas da categoria Investimento) forem feitos e o CDI ficar como hoje. O CDI e um aporte a mais por mês podem
 * ser mudados aqui, só para ver; nada é salvo. Os dólares ficam parados (o app não adivinha o câmbio).
 */
export function ProjecaoDaCarteira({ carteira, simulacao }: { carteira: Carteira; simulacao: DadosDaSimulacao }) {
  const cdiHoje = carteira.cdiDiario !== null ? cdiAnualDoDiario(carteira.cdiDiario) : null;
  const [horizonte, setHorizonte] = useState<Horizonte>("13");
  const [cdiTexto, setCdiTexto] = useState(pct.format((cdiHoje ?? 0.1) * 100));
  const [extra, setExtra] = useState<number | null>(null);

  const ativos = carteira.itens.filter((i) => !i.arquivado);
  const rendeCdi = ativos.filter((i) => i.tipo === "cdi").reduce((s, i) => s + i.bruto, 0);
  const parado = ativos.filter((i) => i.tipo === "dolar").reduce((s, i) => s + i.bruto, 0);
  // O percentual médio da renda fixa, pesado pelo valor; sem renda fixa, 100% do CDI para os aportes.
  const percentual = rendeCdi > 0 ? ativos.filter((i) => i.tipo === "cdi").reduce((s, i) => s + i.bruto * ((i.percentualCdi ?? 10_000) / 10_000), 0) / rendeCdi : 1;
  const cdiAnual = lerPct(cdiTexto) ?? cdiHoje ?? 0.1;
  const meses = Number(horizonte);

  const pontos = simularCrescimento({
    inicio: { rendeCdi, parado },
    aportes: simulacao.aportes,
    mesAtual: simulacao.mesAtual,
    meses,
    taxaMensal: taxaMensal(cdiAnual, percentual),
    fracaoDoMesAtual: simulacao.fracaoDoMesAtual,
    extraMensal: extra ?? 0,
  });
  const hoje = carteira.total.bruto;
  const fim = pontos.at(-1)!;
  const aportado = fim.aportado - (rendeCdi + parado);
  const rende = fim.valor - fim.aportado;
  const grafico: PontoDoGrafico[] = [
    { chave: "hoje", rotulo: "Hoje", eixo: "hoje", valor: hoje, base: hoje },
    ...pontos.map((p) => ({
      chave: p.mes,
      rotulo: `Fim de ${mesLongo(p.mes)}${p.aporte ? ` · ${p.aporte > 0 ? "aporte" : "resgate"} de ${formatarReais(Math.abs(p.aporte))}` : ""}`,
      // Com o ano: em "1 ano", dezembro aparece duas vezes.
      eixo: mesCurto(p.mes),
      valor: p.valor,
      base: p.aportado,
    })),
  ];
  const ate = pontos.at(-1)!.mes;
  const aportesNoPeriodo = simulacao.aportes.filter((a) => a.mes <= ate);

  return (
    <Cartao como="section" aria-labelledby="titulo-projecao" className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 id="titulo-projecao" className="titulo text-xl">
            Daqui para frente
          </h2>
          <p className="text-sm text-cinza">Simulação com os aportes planejados nos meses e o CDI de hoje.</p>
        </div>
        <Segmentado nome="horizonte" legenda="Simular por" esconderLegenda valor={horizonte} aoMudar={setHorizonte} opcoes={HORIZONTES} />
      </div>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)]">
        <div className="flex flex-col gap-4">
          <div>
            <span className="block text-sm text-cinza">No fim de {mesLongo(ate)}</span>
            <span className="titulo numero block text-[2.25rem] leading-tight">{formatarReais(fim.valor)}</span>
            <span className="text-sm text-cinza">
              hoje <span className="numero">{formatarReais(hoje)}</span>
            </span>
          </div>
          <dl className="grid grid-cols-2 gap-3">
            <div className="rounded-[1.25rem] bg-papel p-3.5">
              <dt className="text-xs text-cinza">{aportado >= 0 ? "Você aplica" : "Você resgata"}</dt>
              <dd className="numero mt-0.5 text-lg leading-tight font-semibold">{formatarReais(Math.abs(aportado))}</dd>
              <dd className="text-xs text-cinza">
                {aportesNoPeriodo.length} {aportesNoPeriodo.length === 1 ? "mês" : "meses"} com aporte{extra ? ", com o extra" : ""}
              </dd>
            </div>
            <div className="rounded-[1.25rem] bg-papel p-3.5">
              <dt className="text-xs text-cinza">Rende, estimado</dt>
              <dd className="numero mt-0.5 text-lg leading-tight font-semibold text-pago">
                {rende > 0 ? "+" : ""}
                {formatarReais(rende)}
              </dd>
              <dd className="text-xs text-cinza">bruto, antes do IR</dd>
            </div>
          </dl>

          <div className="grid gap-4 sm:grid-cols-2 sm:gap-3">
            <div>
              <label htmlFor="projecao-cdi" className="mb-1 block text-sm font-medium">
                CDI ao ano
              </label>
              <div className="relative">
                <input
                  id="projecao-cdi"
                  inputMode="decimal"
                  autoComplete="off"
                  value={cdiTexto}
                  onChange={(e) => setCdiTexto(e.target.value)}
                  aria-describedby="projecao-cdi-dica"
                  className={`${campoBase} numero pr-9 text-right`}
                />
                <span aria-hidden className="pointer-events-none absolute inset-y-0 right-4 flex items-center text-cinza">
                  %
                </span>
              </div>
              <p id="projecao-cdi-dica" className="mt-1 text-sm text-cinza">
                {cdiHoje !== null && Math.abs(cdiAnual - cdiHoje) > 0.00005 ? (
                  <button type="button" className="underline underline-offset-2 hover:text-tinta" onClick={() => setCdiTexto(pct.format(cdiHoje * 100))}>
                    Voltar ao de hoje ({pct.format(cdiHoje * 100)}%)
                  </button>
                ) : (
                  `O de hoje${percentual !== 1 ? `, a ${pct.format(percentual * 100).replace(",00", "")}% dele` : ""}`
                )}
              </p>
            </div>
            <CampoDinheiro id="projecao-extra" rotulo="E se aplicar mais, por mês" valor={extra} aoMudar={setExtra} dica="a partir do mês que vem" />
          </div>
        </div>

        <GraficoDeLinha pontos={grafico} rotuloBase="aplicado" className="min-h-64" />
      </div>

      {aportesNoPeriodo.length ? (
        <details className="group rounded-[1.25rem] bg-papel">
          <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-3 px-4 text-sm font-medium">
            <span>De onde vêm os aportes: o que está planejado nos meses</span>
            <span aria-hidden className="text-cinza transition-transform group-open:rotate-180">
              ▾
            </span>
          </summary>
          <ul className="divide-y divide-linha px-4 pb-2">
            {aportesNoPeriodo.map((a) => (
              <li key={a.mes} className="flex items-start justify-between gap-3 py-2.5 text-sm">
                <span className="min-w-0">
                  <span className="block font-medium first-letter:uppercase">{mesLongo(a.mes)}</span>
                  <span className="block truncate text-cinza">{a.itens.map((i) => i.descricao).join(", ")}</span>
                </span>
                <span className={`numero shrink-0 font-medium ${a.valor < 0 ? "text-negativo" : ""}`}>
                  {a.valor > 0 ? "+" : "−"}
                  {formatarReais(Math.abs(a.valor))}
                </span>
              </li>
            ))}
          </ul>
        </details>
      ) : (
        <p className="rounded-[1.25rem] bg-papel p-4 text-sm text-cinza">
          {simulacao.temCategoria
            ? "Nenhum aporte planejado nos meses. Para a simulação contar com eles, lance nos Meses uma conta fixa (ou um gasto previsto) na categoria Investimento; reservas da categoria também contam."
            : "Para a simulação contar com aportes, crie a categoria Investimento e lance os aportes nos Meses com ela."}
        </p>
      )}

      <p className="text-xs text-cinza">
        Simulação, não previsão: o CDI muda, e o rendimento real paga IR ao resgatar. Os dólares ficam parados, sem câmbio. Os aportes entram no fim de cada
        mês e rendem a partir do seguinte. Não é recomendação de investimento.
      </p>
    </Cartao>
  );
}
