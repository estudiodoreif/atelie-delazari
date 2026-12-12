"use client";

import { ArrowDownLeft, ArrowUpRight, ChevronDown, DollarSign, LayoutGrid, Landmark, Link2, List, Pencil, Plus, RefreshCw, Trash2 } from "@/painel/ui/dinheiro/simbolos";
import { useState, useSyncExternalStore, useTransition } from "react";
import { excluirMovimento } from "@/painel/dinheiro/dados/acoes-investimentos";
import type { Carteira, ItemDaCarteira, LancamentoSolto, MovimentoDaTela } from "@/painel/dinheiro/dados/investimentos";
import { PALETA_CATEGORIAS } from "@/painel/dinheiro/lib/categorias";
import { formatarReais, mesCurto } from "@/painel/dinheiro/lib/formato";
import { somarDias } from "@/painel/dinheiro/motor/investimentos";
import { Dinheiro } from "../dinheiro";
import { CabecalhoPagina, Cartao } from "../pagina";
import { Botao, BotaoAcao, Segmentado } from "../ui";
import { FormInvestimento, FormLigar, FormMovimento, tituloDoMovimento, type TipoDoFormulario } from "./formularios";
import { Gaveta } from "./gaveta";
import { GraficoDeLinha, type PontoDoGrafico } from "./grafico";
import { ProjecaoDaCarteira, type DadosDaSimulacao } from "./projecao";
import { dataCurta, diaEMes, formatarCotacao, formatarDolares, formatarPercentualCdi, variacao } from "./formato";

// Investimentos (29/11/2026): quanto vale hoje, quanto rendeu e como cresceu, mês a mês. Os valores vêm do CDI e do
// dólar do Banco Central; o "Acertar" troca a estimativa pelo número do banco quando ele diverge. Em 30/11: um panorama só
// (número e gráfico juntos), a distribuição em cores e a carteira em cartões ou em lista.

export type { DadosDaSimulacao };

type Aberta =
  | { tipo: "novo"; inicial?: "cdi" | "dolar" }
  | { tipo: "editar"; item: ItemDaCarteira }
  | { tipo: "movimento"; item: ItemDaCarteira; movimento: TipoDoFormulario }
  | { tipo: "ligar"; solto: LancamentoSolto };

export function TelaInvestimentos({
  carteira,
  mesInicio,
  saldoConta,
  simulacao,
}: {
  carteira: Carteira;
  mesInicio: string;
  saldoConta: number | null;
  simulacao: DadosDaSimulacao;
}) {
  const [aberta, setAberta] = useState<Aberta | null>(null);
  const fechar = () => setAberta(null);
  const ativos = carteira.itens.filter((i) => !i.arquivado);
  const arquivados = carteira.itens.filter((i) => i.arquivado);
  const temCdi = ativos.some((i) => i.tipo === "cdi" && i.bruto > 0);
  // Cada investimento ativo ganha uma cor da paleta das categorias, na ordem da carteira.
  const cores = new Map(ativos.map((item, i) => [item.id, PALETA_CATEGORIAS[i % PALETA_CATEGORIAS.length]]));
  const vista = useSyncExternalStore(assinarVista, lerVista, () => "cartoes" as Vista);
  const abrirItem = (item: ItemDaCarteira, movimento?: TipoDoFormulario) => setAberta(movimento ? { tipo: "movimento", item, movimento } : { tipo: "editar", item });

  const titulo =
    aberta?.tipo === "novo"
      ? "Novo investimento"
      : aberta?.tipo === "editar"
        ? `Editar ${aberta.item.nome}`
        : aberta?.tipo === "movimento"
          ? `${tituloDoMovimento(aberta.movimento, aberta.item)} · ${aberta.item.nome}`
          : aberta?.tipo === "ligar"
            ? "Levar para um investimento"
            : "";

  return (
    <>
      <CabecalhoPagina titulo="Investimentos" subtitulo="O valor de hoje pelo CDI e pelo dólar do Banco Central, e quanto rendeu." voltar="/painel/dinheiro">
        {carteira.itens.length ? (
          <Botao onClick={() => setAberta({ tipo: "novo" })}>
            <Plus aria-hidden className="size-4" />
            Novo investimento
          </Botao>
        ) : null}
      </CabecalhoPagina>

      <div className="space-y-7 px-5 pb-10 md:space-y-8 md:px-8">
        {carteira.itens.length === 0 ? (
          <Vazio aoEscolher={(inicial) => setAberta({ tipo: "novo", inicial })} />
        ) : (
          <>
            <Panorama carteira={carteira} saldoConta={saldoConta} temCdi={temCdi} />

            {ativos.length ? <ProjecaoDaCarteira carteira={carteira} simulacao={simulacao} /> : null}

            {ativos.filter((i) => i.bruto > 0).length >= 2 ? <Distribuicao ativos={ativos} cores={cores} total={carteira.total.bruto} /> : null}

            <section aria-labelledby="titulo-carteira" className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 id="titulo-carteira" className="titulo text-xl">
                  Carteira
                </h2>
                {ativos.length ? (
                  <Segmentado
                    nome="vista-carteira"
                    legenda="Mostrar a carteira em"
                    esconderLegenda
                    valor={vista}
                    aoMudar={gravarVista}
                    opcoes={[
                      {
                        valor: "cartoes",
                        rotulo: (
                          <span className="flex items-center gap-1.5">
                            <LayoutGrid aria-hidden className="size-4" /> Cartões
                          </span>
                        ),
                      },
                      {
                        valor: "lista",
                        rotulo: (
                          <span className="flex items-center gap-1.5">
                            <List aria-hidden className="size-4" /> Lista
                          </span>
                        ),
                      },
                    ]}
                  />
                ) : null}
              </div>
              {!ativos.length ? (
                <p className="text-sm text-cinza">Tudo arquivado.</p>
              ) : vista === "lista" ? (
                <ListaDeInvestimentos ativos={ativos} carteira={carteira} cores={cores} abrir={abrirItem} />
              ) : (
                <div className="grid gap-5 lg:grid-cols-2">
                  {ativos.map((item) => (
                    <CartaoDoInvestimento key={item.id} item={item} carteira={carteira} cor={cores.get(item.id)} abrir={(movimento) => abrirItem(item, movimento)} />
                  ))}
                </div>
              )}
            </section>

            {carteira.soltos.length && ativos.length ? <Soltos soltos={carteira.soltos} abrir={(solto) => setAberta({ tipo: "ligar", solto })} /> : null}

            {arquivados.length ? (
              <details className="group">
                <summary className="cursor-pointer text-sm font-medium text-cinza">Arquivados ({arquivados.length})</summary>
                <ul className="mt-3 space-y-2">
                  {arquivados.map((item) => (
                    <li key={item.id} className="superficie flex items-center justify-between gap-3 p-4">
                      <span className="font-medium">{item.nome}</span>
                      <BotaoAcao icone={Pencil} onClick={() => setAberta({ tipo: "editar", item })}>
                        Abrir
                      </BotaoAcao>
                    </li>
                  ))}
                </ul>
              </details>
            ) : null}
          </>
        )}
      </div>

      <Gaveta titulo={titulo} aberta={aberta !== null} aoFechar={fechar}>
        {aberta?.tipo === "novo" ? <FormInvestimento tipoInicial={aberta.inicial} aoConcluir={fechar} /> : null}
        {aberta?.tipo === "editar" ? <FormInvestimento key={aberta.item.id} item={aberta.item} aoConcluir={fechar} /> : null}
        {aberta?.tipo === "movimento" ? (
          <FormMovimento key={`${aberta.item.id}-${aberta.movimento}`} item={aberta.item} tipo={aberta.movimento} hoje={carteira.hoje} mesInicio={mesInicio} aoConcluir={fechar} />
        ) : null}
        {aberta?.tipo === "ligar" ? <FormLigar key={aberta.solto.id} solto={aberta.solto} itens={ativos} aoConcluir={fechar} /> : null}
      </Gaveta>
    </>
  );
}

function Vazio({ aoEscolher }: { aoEscolher: (tipo: "cdi" | "dolar") => void }) {
  const opcoes = [
    { tipo: "cdi" as const, Icone: Landmark, titulo: "CDB ou renda fixa no CDI", texto: "Informe o percentual do CDI e as aplicações. O app calcula o valor de cada dia, com IR e IOF." },
    { tipo: "dolar" as const, Icone: DollarSign, titulo: "Dólar", texto: "Informe cada compra: os dólares e os reais pagos. O app mostra o preço médio e o ganho com o câmbio." },
  ];
  return (
    <Cartao className="space-y-5">
      <p className="max-w-xl text-[0.9375rem]">Para acompanhar o que rende, comece pelo que você já tem. Dá para lançar aplicações antigas com a data delas.</p>
      <div className="grid gap-3 md:grid-cols-2">
        {opcoes.map(({ tipo, Icone, titulo, texto }) => (
          <button
            key={tipo}
            type="button"
            onClick={() => aoEscolher(tipo)}
            className="flex items-start gap-4 rounded-[1.25rem] bg-nevoa p-4 text-left transition-colors hover:bg-verde-claro"
          >
            <span className="grid size-11 shrink-0 place-items-center rounded-[0.875rem] bg-papel">
              <Icone aria-hidden className="size-5" />
            </span>
            <span>
              <span className="block font-semibold">{titulo}</span>
              <span className="mt-0.5 block text-sm text-cinza">{texto}</span>
            </span>
          </button>
        ))}
      </div>
    </Cartao>
  );
}

function Sinal({ valor, className = "" }: { valor: number; className?: string }) {
  return (
    <span className={`numero ${valor > 0 ? "text-pago" : valor < 0 ? "text-negativo" : ""} ${className}`}>
      {valor > 0 ? "+" : ""}
      {formatarReais(valor)}
    </span>
  );
}

/**
 * O panorama, num bloco só: quanto vale hoje e quanto rendeu à esquerda, o crescimento mês a mês à direita (embaixo,
 * no celular). Substitui o resumo e as barras, que ficavam lado a lado e diziam quase a mesma coisa.
 */
function Panorama({ carteira, saldoConta, temCdi }: { carteira: Carteira; saldoConta: number | null; temCdi: boolean }) {
  const { total } = carteira;
  const pct = variacao(total.rendimento, total.aplicado);
  const fontes = [carteira.cdiAte ? `CDI até ${diaEMes(carteira.cdiAte)}` : null, carteira.dolar ? `dólar a ${formatarCotacao(carteira.dolar.cotacao)} em ${diaEMes(carteira.dolar.data)}` : null].filter(Boolean);
  const comGrafico = carteira.diario.length >= 2;
  return (
    <section aria-label="Investido hoje" className={`bloco-saldo grid gap-7 p-5 md:p-7 ${comGrafico ? "xl:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)] xl:gap-10" : ""}`}>
      <div className="flex flex-col gap-5">
        <div>
          <span className="block text-[0.6875rem] font-semibold tracking-[0.08em] uppercase opacity-70">Investido hoje</span>
          <span className="titulo mt-1 block text-[2.75rem] leading-[1.1] md:text-[3.25rem]">
            <Dinheiro valor={total.bruto} />
          </span>
          <span className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
            <span className="numero inline-flex items-center rounded-full bg-[color-mix(in_srgb,currentColor_14%,transparent)] px-2.5 py-0.5 font-semibold">
              {total.rendimento > 0 ? "+" : ""}
              {formatarReais(total.rendimento)}
              {pct ? <span className="ml-1.5 font-medium opacity-75">{pct}</span> : null}
            </span>
            <span className="opacity-70">
              desde o início, sobre <span className="numero">{formatarReais(total.aplicado)}</span> aplicados
            </span>
          </span>
        </div>
        <dl className="grid grid-cols-2 gap-3">
          <div className="rounded-[1.25rem] bg-[color-mix(in_srgb,currentColor_9%,transparent)] p-3.5">
            <dt className="text-xs opacity-75">Rendeu neste mês</dt>
            <dd className="numero mt-0.5 text-lg leading-tight font-semibold">
              {total.noMes > 0 ? "+" : ""}
              {formatarReais(total.noMes)}
            </dd>
            <dd className="text-xs opacity-70">sem aplicações e resgates</dd>
          </div>
          <div className="rounded-[1.25rem] bg-[color-mix(in_srgb,currentColor_9%,transparent)] p-3.5">
            {saldoConta !== null ? (
              <>
                <dt className="text-xs opacity-75">Com a conta corrente</dt>
                <dd className="numero mt-0.5 text-lg leading-tight font-semibold">{formatarReais(saldoConta + total.bruto)}</dd>
                <dd className="text-xs opacity-70">tudo o que você tem</dd>
              </>
            ) : (
              <>
                <dt className="text-xs opacity-75">Aplicado</dt>
                <dd className="numero mt-0.5 text-lg leading-tight font-semibold">{formatarReais(total.aplicado)}</dd>
                <dd className="text-xs opacity-70">menos o que já resgatou</dd>
              </>
            )}
          </div>
        </dl>
        <div className="mt-auto space-y-1.5 text-sm">
          {temCdi && total.liquido !== total.bruto ? (
            <p className="flex justify-between gap-3">
              <span className="opacity-75">Se resgatasse tudo hoje (sem IR e IOF)</span>
              <span className="numero shrink-0 font-semibold">{formatarReais(total.liquido)}</span>
            </p>
          ) : null}
          {fontes.length ? <p className="text-xs opacity-60">Banco Central: {fontes.join(" · ")}</p> : null}
        </div>
      </div>
      {comGrafico ? <Evolucao diario={carteira.diario} hoje={carteira.hoje} /> : null}
    </section>
  );
}

type Periodo = "30" | "90" | "180" | "365" | "tudo";
const PERIODOS: { valor: Periodo; rotulo: string; dias: number }[] = [
  { valor: "30", rotulo: "1M", dias: 30 },
  { valor: "90", rotulo: "3M", dias: 90 },
  { valor: "180", rotulo: "6M", dias: 180 },
  { valor: "365", rotulo: "1A", dias: 365 },
  { valor: "tudo", rotulo: "Tudo", dias: Infinity },
];
const dataPorExtenso = (data: string, comAno: boolean) =>
  new Date(`${data}T12:00:00Z`).toLocaleDateString("pt-BR", { day: "numeric", month: "long", ...(comAno ? { year: "numeric" } : {}), timeZone: "UTC" });

/**
 * O valor dia a dia (03/12/2026), com o período escolhido: um mês, três, seis, um ano ou desde o começo. Só aparecem
 * os períodos que a carteira já tem. Embaixo, quanto rendeu no período, sem contar o que entrou ou saiu.
 */
function Evolucao({ diario, hoje }: { diario: Carteira["diario"]; hoje: string }) {
  const primeiro = diario[0].data;
  // Um período aparece quando a carteira é mais velha que o anterior; "Tudo", quando é mais velha que o maior deles.
  const finitos = PERIODOS.filter((p, i) => p.dias !== Infinity && somarDias(hoje, -(PERIODOS[i - 1]?.dias ?? 0)) > primeiro);
  const ultimo = finitos.at(-1);
  const opcoes = !ultimo || somarDias(hoje, -ultimo.dias) > primeiro ? [...finitos, PERIODOS.at(-1)!] : finitos;
  const [periodo, setPeriodo] = useState<Periodo>(opcoes.length > 1 ? opcoes[0].valor : "tudo");
  const dias = PERIODOS.find((p) => p.valor === periodo)!.dias;
  const desde = dias === Infinity ? primeiro : somarDias(hoje, -dias);
  const trecho = diario.filter((d) => d.data >= desde);
  const curto = dias <= 90 || somarDias(trecho[0]?.data ?? hoje, 95) > hoje;
  const anos = new Set(trecho.map((d) => d.data.slice(0, 4))).size > 1;
  const pontos: PontoDoGrafico[] = trecho.map((d) => ({
    chave: d.data,
    rotulo: d.data === hoje ? "Hoje" : dataPorExtenso(d.data, anos),
    eixo: curto ? `${Number(d.data.slice(8, 10))}/${d.data.slice(5, 7)}` : anos ? mesCurto(d.data.slice(0, 7)) : mesCurto(d.data.slice(0, 7)).split(" ")[0],
    valor: d.bruto,
    base: d.aplicado,
  }));
  const a = trecho[0];
  const b = trecho.at(-1)!;
  const rendeu = b.bruto - a.bruto - (b.aplicado - a.aplicado);
  return (
    <div className="flex min-w-0 flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-[0.6875rem] font-semibold tracking-[0.08em] uppercase opacity-70">Dia a dia</span>
        {opcoes.length > 1 ? (
          <Segmentado
            nome="periodo-evolucao"
            legenda="Período do gráfico"
            esconderLegenda
            valor={periodo}
            aoMudar={setPeriodo}
            opcoes={opcoes.map((o) => ({ valor: o.valor, rotulo: o.rotulo }))}
          />
        ) : null}
      </div>
      <GraficoDeLinha
        pontos={pontos}
        className="min-h-56 flex-1"
        descricao={`De ${dataPorExtenso(a.data, true)} a hoje, a carteira foi de ${formatarReais(a.bruto)} para ${formatarReais(b.bruto)}.`}
      />
      <p className="text-xs opacity-70">
        Rendeu <span className="numero font-semibold">{rendeu > 0 ? "+" : ""}{formatarReais(rendeu)}</span> {dias === Infinity ? "desde o começo" : `nos últimos ${dias} dias`}, sem contar o que entrou ou saiu.
      </p>
    </div>
  );
}

/** Quanto cada investimento pesa na carteira: uma barra dividida nas cores da carteira e a legenda com os valores. */
function Distribuicao({ ativos, cores, total }: { ativos: ItemDaCarteira[]; cores: Map<string, string>; total: number }) {
  const fatias = ativos.filter((i) => i.bruto > 0);
  return (
    <Cartao como="section" aria-labelledby="titulo-distribuicao" className="space-y-4">
      <div className="flex items-baseline justify-between gap-3">
        <h2 id="titulo-distribuicao" className="titulo text-xl">
          Distribuição
        </h2>
        <span className="text-sm text-cinza">{fatias.length} investimentos</span>
      </div>
      <div aria-hidden className="flex h-3 gap-1">
        {fatias.map((i) => (
          <span key={i.id} className="min-w-1.5 rounded-full" style={{ flexGrow: i.bruto, background: cores.get(i.id) }} />
        ))}
      </div>
      <ul className="grid gap-x-8 gap-y-2.5 sm:grid-cols-2">
        {fatias.map((i) => (
          <li key={i.id} className="flex items-center gap-2.5 text-sm">
            <span aria-hidden className="size-2.5 shrink-0 rounded-full" style={{ background: cores.get(i.id) }} />
            <span className="min-w-0 flex-1 truncate font-medium">{i.nome}</span>
            <span className="numero shrink-0 text-cinza">{percentual(i.bruto, total)}</span>
            <span className="numero w-28 shrink-0 text-right font-medium">{formatarReais(i.bruto)}</span>
          </li>
        ))}
      </ul>
    </Cartao>
  );
}

function percentual(parte: number, todo: number) {
  if (!todo) return "—";
  const p = (parte / todo) * 100;
  return `${p.toLocaleString("pt-BR", { maximumFractionDigits: p < 10 ? 1 : 0 })}%`;
}

// Cartões ou lista: a escolha fica no aparelho. Lido por useSyncExternalStore, para o servidor e a primeira pintura
// concordarem (cartões) e a lista entrar logo depois, sem aviso de hidratação.
type Vista = "cartoes" | "lista";
const CHAVE_VISTA = "financas:investimentos:vista";
const EVENTO_VISTA = "financas:vista";
function lerVista(): Vista {
  try {
    return localStorage.getItem(CHAVE_VISTA) === "lista" ? "lista" : "cartoes";
  } catch {
    return "cartoes";
  }
}
function gravarVista(v: Vista) {
  try {
    localStorage.setItem(CHAVE_VISTA, v);
  } catch {
    // Sem armazenamento (janela privada): a escolha vale só até recarregar.
  }
  window.dispatchEvent(new Event(EVENTO_VISTA));
}
function assinarVista(avisar: () => void) {
  window.addEventListener(EVENTO_VISTA, avisar);
  window.addEventListener("storage", avisar);
  return () => {
    window.removeEventListener(EVENTO_VISTA, avisar);
    window.removeEventListener("storage", avisar);
  };
}

const ROTULO_MOVIMENTO: Record<"cdi" | "dolar", Record<MovimentoDaTela["tipo"], string>> = {
  cdi: { aplicacao: "Aplicação", resgate: "Resgate", acerto: "Acerto com o banco" },
  dolar: { aplicacao: "Compra", resgate: "Venda", acerto: "Acerto da quantidade" },
};

type Abrir = (movimento?: TipoDoFormulario) => void;

function detalhesDe(item: ItemDaCarteira) {
  const partes =
    item.tipo === "dolar"
      ? [item.instituicao]
      : [item.percentualCdi ? `${formatarPercentualCdi(item.percentualCdi)} do CDI` : null, item.instituicao, item.vencimento ? `vence em ${dataCurta(item.vencimento)}` : null];
  return partes.filter(Boolean).join(" · ") || (item.tipo === "dolar" ? "Dólar" : "Renda fixa");
}

/** O ícone do tipo num quadrado com a cor do investimento na carteira (a mesma da Distribuição). */
function IconeDoInvestimento({ item, cor }: { item: ItemDaCarteira; cor?: string }) {
  const Icone = item.tipo === "dolar" ? DollarSign : Landmark;
  return (
    <span
      className="grid size-11 shrink-0 place-items-center rounded-[0.875rem] bg-verde-claro"
      style={cor ? { background: `color-mix(in srgb, ${cor} 16%, transparent)`, color: cor } : undefined}
    >
      <Icone aria-hidden className="size-5" />
    </span>
  );
}

function CartaoDoInvestimento({ item, carteira, cor, abrir }: { item: ItemDaCarteira; carteira: Carteira; cor?: string; abrir: Abrir }) {
  const pct = variacao(item.rendimento, item.aplicado);
  return (
    <Cartao como="section" aria-labelledby={`inv-${item.id}`} className="flex flex-col gap-5">
      <header className="flex items-start gap-3">
        <IconeDoInvestimento item={item} cor={cor} />
        <div className="min-w-0 flex-1">
          <h3 id={`inv-${item.id}`} className="truncate font-semibold">
            {item.nome}
          </h3>
          <p className="truncate text-sm text-cinza">{detalhesDe(item)}</p>
        </div>
        <BotaoAcao icone={Pencil} rotuloCurto onClick={() => abrir()}>
          Editar
        </BotaoAcao>
      </header>

      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-2">
        <div>
          <span className="block text-sm text-cinza">Vale hoje</span>
          <span className="titulo block text-[2rem] leading-tight">
            <Dinheiro valor={item.bruto} />
          </span>
        </div>
        <div className="text-right text-sm">
          <span className="block">
            <Sinal valor={item.rendimento} className="font-semibold" /> {pct ? <span className="text-cinza">({pct})</span> : null}
          </span>
          <span className="block text-cinza">
            neste mês <Sinal valor={item.noMes} />
          </span>
        </div>
      </div>

      <DetalhesDoInvestimento item={item} carteira={carteira} abrir={abrir} />
    </Cartao>
  );
}

/** A lista: uma linha por investimento, com as colunas lado a lado; tocar numa linha abre os detalhes ali mesmo. */
function ListaDeInvestimentos({ ativos, carteira, cores, abrir }: { ativos: ItemDaCarteira[]; carteira: Carteira; cores: Map<string, string>; abrir: (item: ItemDaCarteira, movimento?: TipoDoFormulario) => void }) {
  const [aberto, setAberto] = useState<string | null>(null);
  const colunas = "md:grid-cols-[auto_minmax(0,1.7fr)_repeat(4,minmax(0,1fr))_auto]";
  return (
    <div className="superficie overflow-hidden">
      <div aria-hidden className={`hidden items-center gap-4 border-b border-linha px-5 py-2.5 text-xs font-medium text-cinza md:grid ${colunas}`}>
        <span className="size-2.5" />
        <span>Investimento</span>
        <span className="text-right">Vale hoje</span>
        <span className="text-right">Rendeu</span>
        <span className="text-right">Neste mês</span>
        <span className="text-right">Da carteira</span>
        <span className="size-5" />
      </div>
      <ul className="divide-y divide-linha">
        {ativos.map((item) => {
          const expandido = aberto === item.id;
          const pct = variacao(item.rendimento, item.aplicado);
          return (
            <li key={item.id}>
              <button
                type="button"
                onClick={() => setAberto(expandido ? null : item.id)}
                aria-expanded={expandido}
                aria-controls={`lista-${item.id}`}
                className={`grid w-full grid-cols-[auto_minmax(0,1fr)_auto_auto] items-center gap-3 px-4 py-3.5 text-left transition-colors hover:bg-nevoa md:gap-4 md:px-5 ${colunas} ${expandido ? "bg-nevoa" : ""}`}
              >
                <span aria-hidden className="size-2.5 rounded-full" style={{ background: cores.get(item.id) }} />
                <span className="min-w-0">
                  <span className="block truncate font-semibold">{item.nome}</span>
                  <span className="block truncate text-sm text-cinza">{detalhesDe(item)}</span>
                </span>
                {/* No celular, o valor e o rendimento empilhados; no computador, cada um na sua coluna. */}
                <span className="text-right md:hidden">
                  <span className="numero block font-semibold">{formatarReais(item.bruto)}</span>
                  <span className="block text-sm">
                    <Sinal valor={item.rendimento} />
                  </span>
                </span>
                <span className="numero hidden text-right font-semibold md:block">{formatarReais(item.bruto)}</span>
                <span className="hidden text-right text-sm md:block">
                  <Sinal valor={item.rendimento} className="font-medium" />
                  {pct ? <span className="block text-xs text-cinza">{pct}</span> : null}
                </span>
                <span className="hidden text-right text-sm md:block">
                  <Sinal valor={item.noMes} />
                </span>
                <span className="numero hidden text-right text-sm text-cinza md:block">{percentual(item.bruto, carteira.total.bruto)}</span>
                <ChevronDown aria-hidden className={`size-5 text-cinza transition-transform ${expandido ? "rotate-180" : ""}`} />
              </button>
              {expandido ? (
                <div id={`lista-${item.id}`} className="space-y-5 bg-nevoa/50 px-4 pt-1 pb-5 md:px-5 md:pl-[3.25rem]">
                  <DetalhesDoInvestimento item={item} carteira={carteira} abrir={(m) => abrir(item, m)} comEditar />
                </div>
              ) : null}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/** O que os cartões e a lista aberta mostram igual: os números do investimento, as ações e os movimentos. */
function DetalhesDoInvestimento({ item, carteira, abrir, comEditar = false }: { item: ItemDaCarteira; carteira: Carteira; abrir: Abrir; comEditar?: boolean }) {
  const [todos, setTodos] = useState(false);
  const dolar = item.tipo === "dolar";
  const movimentos = todos ? item.movimentos : item.movimentos.slice(0, 4);
  return (
    <>
      <dl className={`grid grid-cols-2 gap-x-4 gap-y-2 rounded-[1.25rem] bg-nevoa p-4 text-sm ${comEditar ? "md:grid-cols-4" : ""}`}>
        {dolar ? (
          <>
            <Linha rotulo="Dólares" valor={formatarDolares(item.quantidade ?? 0)} />
            <Linha rotulo="Custo" valor={formatarReais(item.aplicado)} />
            <Linha rotulo="Preço médio" valor={item.precoMedio ? formatarCotacao(item.precoMedio) : "—"} />
            <Linha rotulo="Cotação" valor={carteira.dolar ? formatarCotacao(carteira.dolar.cotacao) : "sem cotação"} />
          </>
        ) : (
          <>
            <Linha rotulo="Aplicado" valor={formatarReais(item.aplicado)} />
            <Linha rotulo="Líquido estimado" valor={formatarReais(item.liquido ?? item.bruto)} />
            <Linha rotulo={item.aliquotaIR ? `IR (${String(item.aliquotaIR * 100).replace(".", ",")}%)` : "IR"} valor={formatarReais(item.ir ?? 0)} />
            {item.iof ? <Linha rotulo="IOF (até 30 dias)" valor={formatarReais(item.iof)} /> : <Linha rotulo="IOF" valor="isento" />}
          </>
        )}
      </dl>

      <div className="flex flex-wrap gap-2">
        <BotaoAcao icone={ArrowUpRight} onClick={() => abrir("aplicacao")}>
          {dolar ? "Comprar" : "Aplicar"}
        </BotaoAcao>
        <BotaoAcao icone={ArrowDownLeft} onClick={() => abrir("resgate")} disabled={item.bruto <= 0}>
          {dolar ? "Vender" : "Resgatar"}
        </BotaoAcao>
        <BotaoAcao icone={RefreshCw} onClick={() => abrir("acerto")}>
          {dolar ? "Acertar quantidade" : "Acertar com o banco"}
        </BotaoAcao>
        {comEditar ? (
          <BotaoAcao icone={Pencil} onClick={() => abrir()}>
            Editar
          </BotaoAcao>
        ) : null}
      </div>

      {item.movimentos.length ? (
        <div>
          <h4 className="mb-1 text-sm font-medium text-cinza">Movimentos</h4>
          <ul className="divide-y divide-linha">
            {movimentos.map((m) => (
              <LinhaDoMovimento key={m.id} m={m} tipo={item.tipo} />
            ))}
          </ul>
          {item.movimentos.length > 4 ? (
            <button type="button" onClick={() => setTodos((v) => !v)} className="mt-1 text-sm font-medium text-cinza hover:text-tinta">
              {todos ? "Ver menos" : `Ver todos (${item.movimentos.length})`}
            </button>
          ) : null}
        </div>
      ) : (
        <p className="text-sm text-cinza">Nenhum movimento ainda. Comece por {dolar ? "uma compra" : "uma aplicação"} ou por um acerto com o valor de hoje.</p>
      )}
    </>
  );
}

function Linha({ rotulo, valor }: { rotulo: string; valor: string }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs text-cinza">{rotulo}</dt>
      <dd className="numero truncate font-medium">{valor}</dd>
    </div>
  );
}

function LinhaDoMovimento({ m, tipo }: { m: MovimentoDaTela; tipo: "cdi" | "dolar" }) {
  const [confirmar, setConfirmar] = useState(false);
  const [apagando, iniciar] = useTransition();
  const [erro, setErro] = useState<string | null>(null);
  const apagar = (daConta: boolean) =>
    iniciar(async () => {
      const r = await excluirMovimento({ id: m.id, daConta });
      if (!r.ok) setErro(r.erro);
    });
  const sinal = m.tipo === "aplicacao" ? "" : m.tipo === "resgate" ? "−" : "";
  // No dólar, os dólares em cima e os reais embaixo: numa linha só, num cartão estreito, o valor cobria o rótulo.
  const valor = tipo === "dolar" ? `${m.tipo === "acerto" ? "" : sinal}${formatarDolares(m.quantidade ?? 0)}` : `${sinal}${formatarReais(m.valor)}`;
  const reais = tipo === "dolar" && m.tipo !== "acerto" ? formatarReais(m.valor) : null;

  return (
    <li className="py-2.5">
      <div className="flex items-center gap-3">
        <span className="numero w-16 shrink-0 text-sm text-cinza">{dataCurta(m.data)}</span>
        <span className="min-w-0 flex-1 text-sm">
          <span className="font-medium">{ROTULO_MOVIMENTO[tipo][m.tipo]}</span>
          {m.naConta ? (
            <span className="ml-2 inline-flex items-center gap-1 rounded-full bg-nevoa px-2 py-0.5 text-[0.6875rem] text-cinza">
              <Link2 aria-hidden className="size-3" /> na conta
            </span>
          ) : null}
        </span>
        <span className="numero shrink-0 text-right text-sm font-medium">
          {valor}
          {reais ? <span className="block text-xs font-normal text-cinza">{reais}</span> : null}
        </span>
        <BotaoAcao icone={Trash2} perigo pequeno aria-label="Apagar movimento" onClick={() => setConfirmar(true)} />
      </div>
      {confirmar ? (
        <div role="alertdialog" aria-label="Apagar movimento" className="mt-2 space-y-2 rounded-[1rem] bg-negativo-fundo p-3 text-sm">
          <p className="font-medium">{m.naConta ? "Apagar também da conta corrente?" : "Apagar este movimento?"}</p>
          <div className="flex flex-wrap gap-2">
            {m.naConta ? (
              <>
                <Botao variante="perigo" className="min-h-9 px-4 text-sm" carregando={apagando} onClick={() => apagar(true)}>
                  Daqui e da conta
                </Botao>
                <Botao variante="secundario" className="min-h-9 px-4 text-sm" disabled={apagando} onClick={() => apagar(false)}>
                  Só daqui
                </Botao>
              </>
            ) : (
              <Botao variante="perigo" className="min-h-9 px-4 text-sm" carregando={apagando} onClick={() => apagar(false)}>
                Apagar
              </Botao>
            )}
            <Botao variante="secundario" className="min-h-9 px-4 text-sm" disabled={apagando} onClick={() => setConfirmar(false)}>
              Cancelar
            </Botao>
          </div>
          {erro ? <p className="text-negativo">{erro}</p> : null}
        </div>
      ) : null}
    </li>
  );
}

function Soltos({ soltos, abrir }: { soltos: LancamentoSolto[]; abrir: (solto: LancamentoSolto) => void }) {
  return (
    <section aria-labelledby="titulo-soltos" className="space-y-3">
      <div>
        <h2 id="titulo-soltos" className="titulo text-xl">
          Já lançados na conta
        </h2>
        <p className="text-sm text-cinza">Aplicações (categoria Investimento) e resgates que ainda não estão em nenhum investimento. Levar não lança de novo.</p>
      </div>
      <ul className="superficie divide-y divide-linha px-5">
        {soltos.map((s) => (
          <li key={`${s.origem}-${s.id}`} className="flex items-center gap-3 py-3">
            <span className="numero w-16 shrink-0 text-sm text-cinza">{dataCurta(s.data)}</span>
            <span className="min-w-0 flex-1 truncate text-sm font-medium">{s.descricao}</span>
            <span className="numero shrink-0 text-sm">
              {s.origem === "receita" ? "+" : "−"}
              {formatarReais(s.valor)}
            </span>
            <BotaoAcao icone={Link2} rotuloCurto onClick={() => abrir(s)}>
              Levar
            </BotaoAcao>
          </li>
        ))}
      </ul>
    </section>
  );
}
