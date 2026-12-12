import { TriangleAlert } from "@/painel/ui/dinheiro/simbolos";
import Link from "next/link";
import type { Edicao, EdicaoProvisao } from "@/painel/ui/dinheiro/lancar/contexto";
import { edicaoDoItem } from "@/painel/ui/dinheiro/lancar/edicao";
import { Devolver } from "@/painel/ui/dinheiro/mes/devolver";
import type { Excluida } from "@/painel/dinheiro/lib/excluidas";
import { formatarNumero, mesCurto, mesLongo } from "@/painel/dinheiro/lib/formato";
import { saidasDoMes, type DadosMotor, type ItemDoMes, type MesProjetado, type ProvisaoDoMes } from "@/painel/dinheiro/motor";
import { CelulaProvisao, CelulaValor, MarcaSituacao, type Situacao } from "./celula-item";
import { ComprasDosMeses, type ColunaDoMes } from "./coluna-compras";
import { SecaoRecolhivel } from "./secao-recolhivel";
import { Tendencia } from "@/painel/ui/dinheiro/tendencia";
import { RolagemHorizontal } from "./rolagem";

/** Uma linha fixa: nome na coluna da esquerda, um valor por mês (como Salário, Luz, Spotify na planilha). */
type LinhaFixa = { chave: string; rotulo: string; porMes: Map<string, ItemDoMes[]> };

type Secao = {
  chave: string;
  titulo: string;
  ancora: string;
  total: (m: MesProjetado) => number;
  fixas: LinhaFixa[];
  /** Compras avulsas: a descrição vai dentro da célula. */
  avulsas: (m: MesProjetado) => ItemDoMes[];
  rotuloAvulsas?: string;
  /** Subtítulo das linhas fixas, quando a seção mistura fixas e avulsas. */
  rotuloFixas?: string;
  /** Provisões desta seção (estimativas), separadas das compras. */
  provisoes?: (m: MesProjetado) => ProvisaoDoMes[];
  /** Fatura de cartão: a situação é da fatura (no total), e os itens ficam sem marca própria. */
  situacaoDaFatura?: (m: MesProjetado) => Situacao | undefined;
  /** As contas que se repetem desta seção, excluídas de um mês, para mostrar na célula vazia. */
  excluidas?: (e: Excluida) => boolean;
};

/** A chave da linha fixa em que a conta excluída estaria (a mesma de `agrupar`). */
const linhaDaExcluida = (e: Excluida) => (e.grupo === "receita" ? `r:${e.descricao.toLowerCase()}` : e.descricao.trim().toLowerCase());

const ROTULO_RECEITA: Record<string, string> = { salario: "Salário", outras: "Outras entradas", pj: "Ateliê", resgate: "Resgates" };

function agrupar(meses: MesProjetado[], filtro: (i: ItemDoMes) => boolean, chaveDe: (i: ItemDoMes) => [string, string]): LinhaFixa[] {
  const linhas = new Map<string, LinhaFixa>();
  for (const m of meses) {
    for (const i of m.itens.filter(filtro)) {
      const [chave, rotulo] = chaveDe(i);
      const linha = linhas.get(chave) ?? { chave, rotulo, porMes: new Map() };
      linha.porMes.set(m.mes, [...(linha.porMes.get(m.mes) ?? []), i]);
      linhas.set(chave, linha);
    }
  }
  return [...linhas.values()];
}

/** Cartões que aparecem na visão: os com fatura ou provisão em algum dos meses. */
function cartoesDaVisao(meses: MesProjetado[]): string[] {
  return [
    ...new Set(meses.flatMap((m) => [...m.faturas.map((f) => f.cartaoId), ...m.provisoes.flatMap((p) => (p.forma?.tipo === "cartao" ? [p.forma.cartaoId] : []))])),
  ];
}

/** As chaves dos grupos da visão geral, na ordem da tabela (para Recolher tudo e Abrir tudo). */
export function chavesDaVisao(meses: MesProjetado[]): string[] {
  return ["receitas", "fixas", "debito", ...cartoesDaVisao(meses).map((id) => `cartao-${id}`), ...(meses.some((m) => m.ajustes !== 0) ? ["ajustes"] : [])];
}

const pelaDescricao = (i: ItemDoMes): [string, string] => [i.descricao.trim().toLowerCase(), i.descricao.trim() || "Sem descrição"];

/**
 * Visão geral (T20, no computador): a planilha sem fórmulas. Cada mês é uma coluna.
 * O que é fixo (receitas, contas fixas, assinaturas) vira linha com o nome à esquerda e só o valor nas células.
 * Só as compras avulsas levam a descrição dentro da célula, como os blocos Débito e Cartão da planilha.
 */
export function VisaoGeral({
  meses,
  nomesCartoes,
  avulsos,
  moldesProvisao,
  semProvisoes,
  excluidas = [],
}: {
  meses: MesProjetado[];
  nomesCartoes: Map<string, string>;
  avulsos: Map<string, Edicao>;
  moldesProvisao: DadosMotor["provisoes"];
  /** "Só o real": os saldos sem o restante das provisões (RM53). Sem ele, a visão conta as provisões. */
  semProvisoes?: Map<string, { saldoAnterior: number; saldoFinal: number }>;
  /** Contas que se repetem, excluídas de algum mês da visão ("Excluir só deste mês"): aparecem com o Devolver. */
  excluidas?: Excluida[];
}) {
  const mostrarProvisoes = !semProvisoes;
  const saldoFinal = (m: MesProjetado) => semProvisoes?.get(m.mes)?.saldoFinal ?? m.saldoFinal;
  const saldoAnterior = (m: MesProjetado) => semProvisoes?.get(m.mes)?.saldoAnterior ?? m.saldoAnterior;
  // Tudo o que sai no mês, somado: fixas, débito, faturas e, com provisões, o restante delas (pedido de 09/10/2026).
  const despesas = (m: MesProjetado) => (semProvisoes ? m.fixas + m.debito + m.totalFaturas : saidasDoMes(m));
  const rotuloSaldo = (
    <>
      Saldo final
      {semProvisoes ? <span className="block text-xs font-normal text-grafite">sem reservas</span> : null}
    </>
  );
  const cartoes = cartoesDaVisao(meses);
  const edicaoProvisao = (p: ProvisaoDoMes, mes: string): EdicaoProvisao => {
    const molde = moldesProvisao.find((x) => x.id === p.provisaoId);
    return {
      provisaoId: p.provisaoId,
      mes,
      nome: p.nome,
      estimado: p.estimado,
      abatido: p.abatido,
      forma: p.forma?.tipo === "cartao" ? p.forma.cartaoId : (p.forma?.tipo ?? "debito"),
      repete: molde ? molde.mesFim !== molde.mesInicio : false,
      encerrada: p.encerrada,
    };
  };
  const ordemReceita = ["salario", "pj", "outras", "resgate"];

  const receitas = agrupar(
    meses,
    (i) => i.grupo === "receita",
    (i) => (i.origem === "recorrente" ? [`r:${i.descricao.toLowerCase()}`, i.descricao] : [`t:${i.tipoReceita}`, ROTULO_RECEITA[i.tipoReceita ?? "outras"]]),
  ).sort((a, b) => ordemReceita.indexOf(tipoDe(a)) - ordemReceita.indexOf(tipoDe(b)) || a.rotulo.localeCompare(b.rotulo, "pt-BR"));

  const secoes: Secao[] = [
    { chave: "receitas", titulo: "Receitas", ancora: "receitas", total: (m) => m.receitas.total, fixas: receitas, avulsas: () => [], excluidas: (e) => e.grupo === "receita" },
    {
      chave: "fixas",
      titulo: "Fixas",
      ancora: "fixas",
      total: (m) => m.fixas,
      fixas: agrupar(meses, (i) => i.grupo === "fixa", pelaDescricao).sort(porRotulo),
      avulsas: () => [],
      excluidas: (e) => e.grupo === "fixa",
    },
    {
      chave: "debito",
      titulo: "Débito",
      ancora: "debito",
      total: (m) => m.debito,
      fixas: agrupar(meses, (i) => i.grupo === "debito" && i.origem === "recorrente", pelaDescricao).sort(porRotulo),
      avulsas: (m) => m.itens.filter((i) => i.grupo === "debito" && i.origem !== "recorrente"),
      rotuloAvulsas: "Pix e débito",
      rotuloFixas: "Fixas no débito",
      provisoes: (m) => m.provisoes.filter((p) => p.forma?.tipo !== "cartao"),
      excluidas: (e) => e.grupo === "debito",
    },
    ...cartoes.map((id) => ({
      chave: `cartao-${id}`,
      titulo: `Fatura ${nomesCartoes.get(id) ?? "cartão"}`,
      ancora: `cartao-${id}`,
      total: (m: MesProjetado) => m.faturas.find((f) => f.cartaoId === id)?.total ?? 0,
      fixas: agrupar(meses, (i) => i.grupo === "cartao" && i.cartaoId === id && i.origem === "recorrente", pelaDescricao).sort(porRotulo),
      avulsas: (m: MesProjetado) => m.itens.filter((i) => i.grupo === "cartao" && i.cartaoId === id && i.origem !== "recorrente"),
      rotuloAvulsas: "Compras",
      rotuloFixas: "Assinaturas",
      provisoes: (m: MesProjetado) => m.provisoes.filter((p) => p.forma?.tipo === "cartao" && p.forma.cartaoId === id),
      excluidas: (e: Excluida) => e.grupo === "cartao" && e.cartaoId === id,
      situacaoDaFatura: (m: MesProjetado): Situacao | undefined => {
        const fatura = m.faturas.find((f) => f.cartaoId === id);
        if (!fatura) return undefined;
        return fatura.situacao === "paga" ? "paga" : m.tempo === "passado" ? "atrasada" : "prevista";
      },
    })),
    ...(meses.some((m) => m.ajustes !== 0)
      ? [{ chave: "ajustes", titulo: "Ajustes", ancora: "ajustes", total: (m: MesProjetado) => m.ajustes, fixas: [], avulsas: (m: MesProjetado) => m.itens.filter((i) => i.grupo === "ajuste") }]
      : []),
  ];

  const situacaoDe = (itens: ItemDoMes[], m: MesProjetado): Situacao =>
    itens.every((i) => i.realizado) ? "paga" : m.tempo === "passado" ? "atrasada" : "prevista";
  // O mês vigente é uma coluna de cima a baixo num azul bem claro (.mes-atual), com o nome do mês e o rótulo
  // "este mês" no azul do studio (v4, 09/12/2026: a tabela ficou branca e a coluna branca de antes sumiu nela).
  const fundoMes = (m: MesProjetado) => (m.tempo === "atual" ? "mes-atual" : "");

  return (
    <RolagemHorizontal>
      <table className="min-w-full table-fixed border-separate border-spacing-0 text-sm" style={{ width: `${11 + meses.length * 12.5}rem` }}>
        <caption className="sr-only">Visão geral: valores de cada mês por grupo, com totais e saldo final. Valores em reais.</caption>
        <thead>
          <tr>
            <th scope="col" className="sticky left-0 z-20 w-44 min-w-44 bg-papel py-3 pr-4 pl-1 text-left">
              <span className="sr-only">Linha</span>
            </th>
            {meses.map((m) => (
              <th
                key={m.mes}
                scope="col"
                data-mes-atual={m.tempo === "atual" || undefined}
                className={`px-3 pt-3 pb-1 text-right align-bottom ${m.tempo === "atual" ? "mes-atual rounded-t-[14px]" : ""}`}
              >
                <Link
                  href={`/painel/dinheiro/mes/${m.mes}`}
                  className={`text-[0.9375rem] font-semibold capitalize hover:underline ${m.tempo === "passado" ? "text-cinza" : m.tempo === "atual" ? "text-[var(--accent)]" : ""}`}
                  aria-label={`Abrir ${mesLongo(m.mes)}`}
                >
                  {mesCurto(m.mes)}
                </Link>
                {m.tempo === "atual" ? (
                  <span className="mt-1 ml-auto block w-fit rounded-[6px] bg-[var(--accent)] px-2 py-0.5 text-[11px] font-semibold text-[var(--on-accent)]">este mês</span>
                ) : (
                  <span className="mt-1 block py-0.5 text-[11px] text-cinza">{m.tempo === "passado" ? "já passou" : " "}</span>
                )}
              </th>
            ))}
          </tr>
          <tr className="[&>*]:border-b [&>*]:border-linha">
            <th scope="row" className="sticky left-0 z-20 bg-papel pr-4 pb-3 pl-1 text-left font-semibold">
              {rotuloSaldo}
            </th>
            {meses.map((m) => (
              <td key={m.mes} className={`px-2 pb-3 ${fundoMes(m)}`}>
                <Saldo valor={saldoFinal(m)} anterior={saldoAnterior(m)} />
              </td>
            ))}
          </tr>
          <tr>
            <th scope="row" className="sticky left-0 z-20 bg-papel py-2 pr-4 pl-1 text-left font-normal text-cinza">
              Saldo anterior
            </th>
            {meses.map((m) => (
              <td key={m.mes} className={`numero px-4 py-2 text-right text-cinza ${fundoMes(m)}`}>
                {formatarNumero(saldoAnterior(m))}
              </td>
            ))}
          </tr>
        </thead>

        {secoes.map((s) => {
          const linhasAvulsas = Math.max(0, ...meses.map((m) => s.avulsas(m).length));
          return (
            <SecaoRecolhivel
              key={s.chave}
              chave={s.chave}
              titulo={s.titulo}
              totais={meses.map((m) => {
                  const estimado = mostrarProvisoes ? (s.provisoes?.(m) ?? []).reduce((soma, p) => soma + p.restante, 0) : 0;
                  const total = s.total(m) + estimado;
                  const situacaoFatura = s.situacaoDaFatura?.(m);
                  return (
                    <td key={m.mes} className={`px-4 py-2.5 text-right font-semibold ${fundoMes(m)}`}>
                      <Link
                        href={`/painel/dinheiro/mes/${m.mes}#${s.ancora}`}
                        className="numero inline-flex items-center justify-end gap-1.5 hover:underline"
                        aria-label={`Total de ${s.titulo} em ${mesLongo(m.mes)}: ${formatarNumero(total)}${situacaoFatura === "paga" ? ", paga" : situacaoFatura === "atrasada" ? ", atrasada" : ""}`}
                      >
                        {situacaoFatura && situacaoFatura !== "prevista" ? <MarcaSituacao situacao={situacaoFatura} /> : null}
                        {total === 0 ? <span className="font-normal text-linha">–</span> : formatarNumero(total)}
                      </Link>
                      {estimado ? <span className="numero block text-xs font-normal text-grafite">real {formatarNumero(s.total(m))}</span> : null}
                    </td>
                  );
                })}
            >
              {s.rotuloFixas && s.fixas.length ? (
                <tr>
                  <th scope="row" className="sticky left-0 z-10 bg-papel pt-1 pr-4 pl-3 text-left text-xs font-normal text-cinza">
                    {s.rotuloFixas}
                  </th>
                  {meses.map((m) => (
                    <td key={m.mes} className={`${fundoMes(m)}`} />
                  ))}
                </tr>
              ) : null}
              {s.fixas.map((linha) => (
                <tr key={linha.chave} className="group">
                  <th scope="row" className="sticky left-0 z-10 max-w-44 truncate bg-papel py-0.5 pr-4 pl-3 text-left font-normal text-grafite group-hover:bg-verde">
                    {linha.rotulo}
                  </th>
                  {meses.map((m) => {
                    const itens = linha.porMes.get(m.mes) ?? [];
                    const contam = itens.filter((i) => !i.jaNoSaldoInicial);
                    const excluida = contam.length
                      ? undefined
                      : excluidas.find((e) => e.mes === m.mes && s.excluidas?.(e) && linhaDaExcluida(e) === linha.chave);
                    return (
                      <td key={m.mes} className={`px-1 py-0.5 group-hover:bg-verde ${fundoMes(m)}`}>
                        {contam.length ? (
                          <CelulaValor
                            chave={`${linha.chave}:${m.mes}`}
                            valor={contam.reduce((soma, i) => soma + i.valor, 0)}
                            situacao={s.situacaoDaFatura ? "prevista" : situacaoDe(contam, m)}
                            rotulo={`${linha.rotulo} em ${mesLongo(m.mes)}`}
                            edicao={contam.length === 1 ? edicaoDoItem(contam[0], avulsos) : undefined}
                            href={`/painel/dinheiro/mes/${m.mes}#${s.ancora}`}
                          />
                        ) : excluida ? (
                          <span className="flex min-h-8 items-center justify-end gap-1.5 px-1 text-xs text-cinza italic">
                            excluída
                            <Devolver pequeno recorrenteId={excluida.recorrenteId} mes={excluida.mes} descricao={excluida.descricao} />
                          </span>
                        ) : null}
                      </td>
                    );
                  })}
                </tr>
              ))}

              {linhasAvulsas > 0 ? (
                <tr>
                  <th
                    scope="row"
                    className={`sticky left-0 z-10 bg-papel py-1.5 pr-4 pl-3 text-left align-top text-xs font-normal text-cinza ${s.fixas.length ? "border-t border-linha" : ""}`}
                  >
                    {s.rotuloAvulsas}
                  </th>
                  {(() => {
                    const colunas: ColunaDoMes[] = meses.map((m) => ({
                      mes: m.mes,
                      classe: `px-1 align-top ${s.fixas.length ? "border-t border-linha" : ""} ${fundoMes(m)}`,
                      itens: s.avulsas(m).map((item) => ({
                        id: item.id,
                        descricao: item.descricao || "Sem descrição",
                        valor: item.valor,
                        situacao: s.situacaoDaFatura ? "prevista" : item.realizado ? "paga" : m.tempo === "passado" ? "atrasada" : "prevista",
                        parcela: item.parcela,
                        edicao: edicaoDoItem(item, avulsos),
                        reordenavel: item.origem === "lancamento" || item.origem === "parcela",
                        ordem: item.ordem,
                      })),
                    }));
                    return <ComprasDosMeses colunas={colunas} />;
                  })()}
                </tr>
              ) : null}
              {mostrarProvisoes ? <LinhasProvisoes secao={s} meses={meses} fundoMes={fundoMes} edicaoProvisao={edicaoProvisao} /> : null}
              <tr aria-hidden className="h-2">
                <td className="sticky left-0 bg-papel" />
                {meses.map((m) => (
                  <td key={m.mes} className={`${fundoMes(m)}`} />
                ))}
              </tr>
            </SecaoRecolhivel>
          );
        })}

        <tfoot>
          {/* Recolhido por padrão, o fim da tabela junta os três números do mês: o que entra, o que sai e o que sobra. */}
          <LinhaTotal
            rotulo="Total de receitas"
            meses={meses}
            valor={(m) => m.receitas.total}
            fundoMes={fundoMes}
            ancora="receitas"
            classe="[&>*]:border-t-2 [&>*]:border-linha"
          />
          <LinhaTotal
            rotulo="Total de despesas"
            detalhe={semProvisoes ? "fixas, débito e faturas" : "fixas, débito, faturas e reservas"}
            meses={meses}
            valor={despesas}
            fundoMes={fundoMes}
          />
          <tr>
            <th scope="row" className="traco-duplo sticky left-0 z-10 bg-papel py-3 pr-4 pl-1 text-left font-semibold">
              {rotuloSaldo}
            </th>
            {meses.map((m) => (
              <td key={m.mes} className={`traco-duplo px-2 py-2 ${fundoMes(m)} ${m.tempo === "atual" ? "rounded-b-[14px]" : ""}`}>
                <Saldo valor={saldoFinal(m)} anterior={saldoAnterior(m)} />
              </td>
            ))}
          </tr>
        </tfoot>
      </table>
    </RolagemHorizontal>
  );
}

/** Uma linha de total no fim da tabela: o rótulo à esquerda e, em cada mês, o valor que leva ao detalhe do mês. */
function LinhaTotal({
  rotulo,
  detalhe,
  meses,
  valor,
  fundoMes,
  ancora,
  classe = "",
}: {
  rotulo: string;
  detalhe?: string;
  meses: MesProjetado[];
  valor: (m: MesProjetado) => number;
  fundoMes: (m: MesProjetado) => string;
  ancora?: string;
  classe?: string;
}) {
  return (
    <tr className={classe}>
      <th scope="row" className="sticky left-0 z-10 bg-papel py-2 pr-4 pl-1 text-left font-semibold">
        {rotulo}
        {detalhe ? <span className="block text-xs font-normal text-grafite">{detalhe}</span> : null}
      </th>
      {meses.map((m) => (
        <td key={m.mes} className={`px-4 py-2 text-right font-semibold ${fundoMes(m)}`}>
          <Link
            href={`/painel/dinheiro/mes/${m.mes}${ancora ? `#${ancora}` : ""}`}
            className="numero hover:underline"
            aria-label={`${rotulo} em ${mesLongo(m.mes)}: ${formatarNumero(valor(m))}`}
          >
            {formatarNumero(valor(m))}
          </Link>
        </td>
      ))}
    </tr>
  );
}

/** Provisões da seção: uma linha por nome, com o que resta em cada mês, em itálico. */
function LinhasProvisoes({
  secao,
  meses,
  fundoMes,
  edicaoProvisao,
}: {
  secao: Secao;
  meses: MesProjetado[];
  fundoMes: (m: MesProjetado) => string;
  edicaoProvisao: (p: ProvisaoDoMes, mes: string) => EdicaoProvisao;
}) {
  if (!secao.provisoes) return null;
  const nomes = [...new Set(meses.flatMap((m) => secao.provisoes!(m).map((p) => p.nome)))].sort((a, b) => a.localeCompare(b, "pt-BR"));
  if (!nomes.length) return null;
  return (
    <>
      <tr>
        <th scope="row" className="sticky left-0 z-10 border-t border-dashed border-cinza bg-papel pt-1 pr-4 pl-3 text-left text-xs font-normal text-cinza">
          Reservas (estimativas)
        </th>
        {meses.map((m) => (
          <td key={m.mes} className={`border-t border-dashed border-cinza ${fundoMes(m)}`} />
        ))}
      </tr>
      {nomes.map((nome) => (
        <tr key={nome}>
          <th scope="row" className="sticky left-0 z-10 max-w-44 truncate bg-papel py-0.5 pr-4 pl-3 text-left font-normal text-grafite italic">
            {nome}
          </th>
          {meses.map((m) => {
            const lista = secao.provisoes!(m).filter((p) => p.nome === nome);
            return (
              <td key={m.mes} className={`px-1 py-0.5 ${fundoMes(m)}`}>
                {lista.length ? <CelulaProvisao chave={`provisao:${secao.chave}:${nome}:${m.mes}`} provisao={edicaoProvisao(lista[0], m.mes)} restante={lista.reduce((s, p) => s + p.restante, 0)} /> : null}
              </td>
            );
          })}
        </tr>
      ))}
    </>
  );
}

function tipoDe(linha: LinhaFixa): string {
  const primeiro = [...linha.porMes.values()][0]?.[0];
  return primeiro?.tipoReceita ?? "outras";
}

function porRotulo(a: LinhaFixa, b: LinhaFixa) {
  return a.rotulo.localeCompare(b.rotulo, "pt-BR");
}

/** Saldo negativo em vermelho, com ícone e texto (E07), e a setinha de tendência. */
function Saldo({ valor, anterior }: { valor: number; anterior: number }) {
  const negativo = valor < 0;
  return (
    <span className={`numero flex items-center justify-end gap-1.5 rounded-[3px] px-2 py-0.5 text-base font-semibold ${negativo ? "bg-negativo text-papel" : ""}`}>
      {negativo ? <TriangleAlert aria-hidden className="size-3.5 shrink-0" /> : null}
      {/* Comparado com o saldo final do mês de antes (o saldo anterior deste). No fundo vermelho, a seta fica branca. */}
      <Tendencia atual={valor} anterior={anterior} className={negativo ? "text-papel!" : ""} />
      {formatarNumero(valor)}
      {negativo ? <span className="sr-only"> (negativo)</span> : null}
    </span>
  );
}
