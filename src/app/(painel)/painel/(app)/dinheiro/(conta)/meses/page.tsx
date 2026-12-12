import type { Metadata } from "next";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { Check, Clock } from "@/painel/ui/dinheiro/simbolos";
import Link from "next/link";
import { BotaoLancar } from "@/painel/ui/dinheiro/lancar/botao-lancar";
import { AbasHorizonte } from "@/painel/ui/dinheiro/projecao/abas-horizonte";
import { BarrasSaldo, ListaMeses } from "@/painel/ui/dinheiro/projecao/celular";
import { AlternarAnteriores, AlternarProvisoes } from "@/painel/ui/dinheiro/projecao/abas-visao";
import { CabecalhoPagina } from "@/painel/ui/dinheiro/pagina";
import { COOKIE_ABERTAS, lerHorizonte, MESES_ANTERIORES_MAXIMO } from "@/painel/ui/dinheiro/projecao/horizonte";
import { AlternarTodas, ProvedorRecolhidas } from "@/painel/ui/dinheiro/projecao/secao-recolhivel";
import { chavesDaVisao, VisaoGeral } from "@/painel/ui/dinheiro/projecao/visao-geral";
import { BotaoSomar, ProvedorSoma } from "@/painel/ui/dinheiro/projecao/soma";
import { carregarDadosMotor, carregarEdicoes, listarCartoes } from "@/painel/dinheiro/dados/leitura";
import { exigirUsuario } from "@/painel/dinheiro/dados/sessao";
import { formatarReais, mesDeHoje, mesLongo } from "@/painel/dinheiro/lib/formato";
import { calcularProjecao, compararMeses, saldosSemProvisoes, somarMeses } from "@/painel/dinheiro/motor";
import { INICIO_APP } from "@/painel/dinheiro/lib/rotas";
import { ocorrenciasExcluidas } from "@/painel/dinheiro/lib/excluidas";

export const metadata: Metadata = { title: "Meses" };

export default async function PaginaProjecao({ searchParams }: PageProps<"/painel/dinheiro/meses">) {
  const usuario = await exigirUsuario();
  const mesAtual = mesDeHoje();
  const [dados, cartoes, params, jar] = await Promise.all([
    carregarDadosMotor(usuario.id),
    listarCartoes(usuario.id),
    searchParams,
    cookies(),
  ]);
  const horizonte = lerHorizonte(params.h ?? jar.get("horizonte")?.value);
  const mostrarProvisoes = (params.prov ?? jar.get("provisoes")?.value) !== "0";
  const mostrarAnteriores = (params.ant ?? jar.get("anteriores")?.value) === "1";
  const abertas = decodeURIComponent(jar.get(COOKIE_ABERTAS)?.value ?? "").split(",").filter(Boolean);
  const mesesAbertos = decodeURIComponent(jar.get("meses-abertos")?.value ?? "").split(",").filter(Boolean);

  if (!dados) redirect(INICIO_APP);

  // A visão começa no mês atual. Os anteriores (até 12, desde o início do uso) aparecem só quando a pessoa pede.
  const anterioresDisponiveis = Math.min(MESES_ANTERIORES_MAXIMO, Math.max(0, compararMeses(mesAtual, dados.mesInicio)));
  const primeiroDesejado = somarMeses(mesAtual, mostrarAnteriores ? -anterioresDisponiveis : 0);
  const inicioVisao = compararMeses(dados.mesInicio, primeiroDesejado) > 0 ? dados.mesInicio : primeiroDesejado;
  const ultimo = somarMeses(mesAtual, horizonte - 1);
  const ocultos = compararMeses(inicioVisao, dados.mesInicio);
  const projecao = calcularProjecao(dados, { mesAtual, quantidadeMeses: Math.max(1, compararMeses(ultimo, dados.mesInicio) + 1) });
  const meses = projecao.meses.slice(ocultos);
  const futuros = meses.filter((m) => m.tempo !== "passado");
  const nomesCartoes = new Map(cartoes.map((c) => [c.id, c.nome]));
  const negativos = futuros.filter((m) => m.saldoFinal < 0);
  const edicoes = (await carregarEdicoes(usuario.id, meses.map((m) => m.mes))).mapa;
  const vazio =
    dados.lancamentos.length + dados.receitas.length + dados.recebimentosPJ.length + dados.recorrentes.length + dados.comprasParceladas.length === 0;
  const atrasados = projecao.previstosEmMesesPassados;

  return (
    <>
      <Cabecalho>
        <div className="flex flex-wrap gap-2">
          <AlternarAnteriores mostrar={mostrarAnteriores} quantos={anterioresDisponiveis} />
          <AbasHorizonte atual={horizonte} />
        </div>
      </Cabecalho>

      <div className="space-y-3 px-4 md:px-8">
        {vazio ? (
          <Faixa>
            <p>Sua projeção começa com o saldo de hoje. Lance o salário e as primeiras despesas para ver quanto vai sobrar.</p>
            <BotaoLancar className="shrink-0" />
          </Faixa>
        ) : null}
        {negativos.length ? (
          <Faixa destaque>
            <p>
              <strong className="font-semibold">Saldo negativo em {negativos.length === 1 ? "1 mês" : `${negativos.length} meses`}</strong>, a
              partir de {mesLongo(negativos[0].mes)} ({formatarReais(negativos[0].saldoFinal)}).
            </p>
          </Faixa>
        ) : null}
        {atrasados.length ? (
          <Faixa>
            <p>
              {atrasados.length === 1 ? "1 item continua previsto" : `${atrasados.length} itens continuam previstos`} num mês que já passou.
            </p>
            <Link href={`/painel/dinheiro/mes/${atrasados[0].mes}`} className="shrink-0 font-medium underline underline-offset-4">
              Revisar
            </Link>
          </Faixa>
        ) : null}
      </div>

      <section aria-label="Projeção" className="mt-6" data-tour="projecao-conteudo">
        <div className="hidden px-8 md:block">
          <ProvedorRecolhidas abertas={abertas} todas={chavesDaVisao(meses)}>
            <ProvedorSoma>
              <div className="mb-2 flex flex-wrap items-center justify-between gap-3">
                <Legenda />
                <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                  <BotaoSomar />
                  <AlternarTodas />
                  <AlternarProvisoes mostrar={mostrarProvisoes} />
                </div>
              </div>
              <VisaoGeral
                meses={meses}
                nomesCartoes={nomesCartoes}
                avulsos={edicoes}
                moldesProvisao={dados.provisoes}
                semProvisoes={mostrarProvisoes ? undefined : saldosSemProvisoes(projecao)}
                excluidas={ocorrenciasExcluidas(dados, meses.map((m) => m.mes))}
              />
            </ProvedorSoma>
          </ProvedorRecolhidas>
        </div>
        <div className="px-4 md:hidden">
          <BarrasSaldo meses={futuros} />
          <ListaMeses meses={meses} nomesCartoes={nomesCartoes} abertos={mesesAbertos} />
        </div>
      </section>
    </>
  );
}

function Cabecalho({ children }: { children?: React.ReactNode }) {
  return (
    <CabecalhoPagina titulo="Meses" subtitulo="Quanto vai sobrar no fim de cada mês.">
      {children}
    </CabecalhoPagina>
  );
}

function Legenda() {
  return (
    <p className="flex flex-wrap items-center gap-x-5 gap-y-1 text-sm text-grafite">
      <span className="flex items-center gap-1.5">
        <Check aria-hidden className="size-3.5 text-pago" strokeWidth={2.5} />
        <span className="text-pago">pago ou recebido</span>
      </span>
      <span className="flex items-center gap-1.5">
        <Clock aria-hidden className="size-3.5 text-atrasado" strokeWidth={2.25} />
        <span className="text-atrasado">atrasado</span>
      </span>
      <span>sem marca: previsto</span>
      <span className="italic">≈ reserva (estimativa)</span>
    </p>
  );
}

function Faixa({ children, destaque = false }: { children: React.ReactNode; destaque?: boolean }) {
  return (
    <div
      role={destaque ? "status" : undefined}
      className={`flex flex-wrap items-center justify-between gap-3 rounded-cartao px-5 py-3.5 ${destaque ? "bg-negativo-fundo text-negativo" : "superficie"}`}
    >
      {children}
    </div>
  );
}
