import { ChevronLeft, ChevronRight, TriangleAlert } from "@/painel/ui/dinheiro/simbolos";
import type { Metadata } from "next";
import Link from "next/link";
import { Dinheiro } from "@/painel/ui/dinheiro/dinheiro";
import { notFound, redirect } from "next/navigation";
import { BotaoLancar } from "@/painel/ui/dinheiro/lancar/botao-lancar";
import type { EdicaoProvisao, PedidoPainel } from "@/painel/ui/dinheiro/lancar/contexto";
import { edicaoDoItem } from "@/painel/ui/dinheiro/lancar/edicao";
import { Devolver } from "@/painel/ui/dinheiro/mes/devolver";
import { Item, type ItemVisivel } from "@/painel/ui/dinheiro/mes/item";
import { ListaCompras } from "@/painel/ui/dinheiro/mes/lista-compras";
import { PagarFatura } from "@/painel/ui/dinheiro/mes/pagar-fatura";
import { ListaProvisoes } from "@/painel/ui/dinheiro/mes/provisoes";
import { carregarDadosMotor, carregarEdicoes, listarCartoes, ultimaConferenciaDoMes } from "@/painel/dinheiro/dados/leitura";
import { ocorrenciasExcluidas, type Excluida } from "@/painel/dinheiro/lib/excluidas";
import { exigirUsuario } from "@/painel/dinheiro/dados/sessao";
import { formatarNumero, formatarReais, mesDeHoje, mesLongo, nomeDoMes } from "@/painel/dinheiro/lib/formato";
import { calcularProjecao, compararMeses, somarMeses, type ItemDoMes, type ProvisaoDoMes } from "@/painel/dinheiro/motor";
import { INICIO_APP } from "@/painel/dinheiro/lib/rotas";

export async function generateMetadata({ params }: PageProps<"/painel/dinheiro/mes/[mes]">): Promise<Metadata> {
  const { mes } = await params;
  return { title: /^\d{4}-(0[1-9]|1[0-2])$/.test(mes) ? nomeDoMes(mes) : "Mês" };
}

export default async function PaginaMes({ params }: PageProps<"/painel/dinheiro/mes/[mes]">) {
  const { mes } = await params;
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(mes)) notFound();
  const usuario = await exigirUsuario();
  const mesAtual = mesDeHoje();
  const [dados, cartoes] = await Promise.all([carregarDadosMotor(usuario.id), listarCartoes(usuario.id)]);
  if (!dados) redirect(INICIO_APP);

  if (compararMeses(mes, dados.mesInicio) < 0) {
    return (
      <div className="px-4 pt-10 md:px-8">
        <h1 className="text-[1.75rem] font-semibold tracking-tight">{nomeDoMes(mes)}</h1>
        <p className="mt-2 text-grafite">
          Seu uso começou em {mesLongo(dados.mesInicio)}. Meses anteriores ficam fora da projeção.
        </p>
        <Link href={`/painel/dinheiro/mes/${dados.mesInicio}`} className="mt-4 inline-block font-medium underline underline-offset-4">
          Ir para {mesLongo(dados.mesInicio)}
        </Link>
      </div>
    );
  }

  const projecao = calcularProjecao(dados, { mesAtual, quantidadeMeses: compararMeses(mes, dados.mesInicio) + 1 });
  const m = projecao.meses.at(-1)!;
  const [edicoes, conferencia] = await Promise.all([carregarEdicoes(usuario.id, [mes]), ultimaConferenciaDoMes(usuario.id, mes)]);
  const excluidas = ocorrenciasExcluidas(dados, [mes]);
  const nomeCartao = new Map(cartoes.map((c) => [c.id, c.nome]));

  const visivel = (i: ItemDoMes): ItemVisivel => ({
    id: i.id,
    descricao: i.descricao,
    valor: i.valor,
    realizado: i.realizado,
    atrasado: m.tempo === "passado" && !i.realizado && !i.jaNoSaldoInicial,
    estorno: i.estorno,
    receita: i.grupo === "receita",
    recorrente: i.origem === "recorrente",
    parcela: i.parcela,
    jaNoSaldoInicial: i.jaNoSaldoInicial,
    reordenavel: i.origem === "lancamento" || i.origem === "parcela",
    ordem: i.ordem,
    observacao: edicoes.observacoes.get(i.id),
    edicao: edicaoDoItem(i, edicoes.mapa),
    naFatura: i.grupo === "cartao",
    data: edicoes.datas.get(i.id),
  });
  const doGrupo = (filtro: (i: ItemDoMes) => boolean) => m.itens.filter(filtro).map(visivel);
  const provisaoParaEdicao = (p: ProvisaoDoMes): EdicaoProvisao => {
    const molde = dados.provisoes.find((x) => x.id === p.provisaoId);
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
  const provisoesDoCartao = (id: string) => m.provisoes.filter((p) => p.forma?.tipo === "cartao" && p.forma.cartaoId === id);
  const provisoesNaConta = m.provisoes.filter((p) => p.forma?.tipo !== "cartao");
  const cartoesDoMes = [
    ...new Set([
      ...m.faturas.map((f) => f.cartaoId),
      ...m.provisoes.flatMap((p) => (p.forma?.tipo === "cartao" ? [p.forma.cartaoId] : [])),
      ...excluidas.flatMap((e) => (e.cartaoId ? [e.cartaoId] : [])),
    ]),
  ];
  const somaRestante = (lista: ProvisaoDoMes[]) => lista.reduce((s, p) => s + p.restante, 0);
  const despesas = m.fixas + m.debito + m.totalFaturas + m.totalProvisoes;
  const anterior = somarMeses(mes, -1);
  const temAnterior = compararMeses(anterior, dados.mesInicio) >= 0;

  return (
    <div className="px-4 md:px-8">
      {/* Título e navegação em colunas fixas: as setas não mudam de lugar, seja qual for o tamanho do nome do mês. */}
      <header className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3 pt-6 pb-5 md:pt-10">
        <div className="min-w-0">
          <h1 className="titulo text-[1.75rem] md:text-[2.25rem]">
            {nomeDoMes(mes)} <span className="text-cinza">{mes.slice(0, 4)}</span>
          </h1>
          <p className="mt-1 text-[0.9375rem] text-cinza">
            {m.tempo === "atual" ? "Este mês." : m.tempo === "passado" ? "Mês que já passou." : "Mês futuro."}
          </p>
        </div>
        <nav aria-label="Outros meses" className="flex items-center gap-1">
          {mes !== mesAtual ? (
            <Link href={`/painel/dinheiro/mes/${mesAtual}`} className="flex h-10 items-center rounded-[10px] bg-papel px-3.5 text-sm font-medium shadow-[0_0_0_1px_var(--linha)] hover:bg-verde-claro">
              Hoje
            </Link>
          ) : null}
          {temAnterior ? (
            <Link href={`/painel/dinheiro/mes/${anterior}`} aria-label={`Mês anterior, ${mesLongo(anterior)}`} className="grid size-10 place-items-center rounded-full bg-nevoa hover:bg-verde-claro">
              <ChevronLeft aria-hidden className="size-5" />
            </Link>
          ) : (
            <span aria-hidden className="grid size-10 place-items-center rounded-full bg-nevoa text-cinza-claro">
              <ChevronLeft className="size-5" />
            </span>
          )}
          <Link
            href={`/painel/dinheiro/mes/${somarMeses(mes, 1)}`}
            aria-label={`Próximo mês, ${mesLongo(somarMeses(mes, 1))}`}
            className="grid size-10 place-items-center rounded-full bg-nevoa hover:bg-verde-claro"
          >
            <ChevronRight aria-hidden className="size-5" />
          </Link>
        </nav>
      </header>

      <div className="grid gap-x-5 gap-y-4 pb-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="min-w-0 space-y-4 lg:order-1">
          <Bloco id="receitas" titulo="Receitas" total={m.receitas.total} pedido={{ tipo: "receita", mes }}>
            <Lista itens={doGrupo((i) => i.grupo === "receita")} vazio="Nenhuma receita neste mês." />
            <Excluidas itens={excluidas.filter((e) => e.grupo === "receita")} />
            {m.receitas.porTipo.pj ? (
              <Link href="/painel/dinheiro/pj" className="mt-2 inline-block text-sm font-medium underline underline-offset-4">
                Ver todos os recebimentos PJ
              </Link>
            ) : null}
          </Bloco>

          <Bloco id="fixas" titulo="Fixas" subtitulo="Boleto e débito automático" total={m.fixas} pedido={{ tipo: "despesa", mes, forma: "fixa" }}>
            <Lista itens={doGrupo((i) => i.grupo === "fixa")} vazio="Nenhuma conta fixa neste mês." />
            <Excluidas itens={excluidas.filter((e) => e.grupo === "fixa")} />
          </Bloco>

          <Bloco
            id="debito"
            titulo="Débito"
            subtitulo="Pix e débito"
            total={m.debito}
            rotuloReal="só o que já é real"
            comProvisoes={provisoesNaConta.length ? m.debito + somaRestante(provisoesNaConta) : undefined}
            pedido={{ tipo: "despesa", mes, forma: "debito" }}
          >
            <Subgrupo titulo="Repetem todo mês" itens={doGrupo((i) => i.grupo === "debito" && i.origem === "recorrente")} />
            <Excluidas itens={excluidas.filter((e) => e.grupo === "debito")} />
            <SubgrupoCompras itens={doGrupo((i) => i.grupo === "debito" && i.origem !== "recorrente")} vazio="Nenhum débito neste mês." />
            <SubgrupoProvisoes provisoes={provisoesNaConta.map(provisaoParaEdicao)} total={somaRestante(provisoesNaConta)} />
          </Bloco>

          {cartoesDoMes.map((id) => {
            const fatura = m.faturas.find((f) => f.cartaoId === id);
            const provisoes = provisoesDoCartao(id);
            const nome = nomeCartao.get(id) ?? "cartão";
            return (
              <Bloco
                key={id}
                id={`cartao-${id}`}
                titulo={`Fatura ${nome}`}
                subtitulo={provisoes.length ? "Total previsto, contando as reservas" : undefined}
                total={fatura?.total ?? 0}
                rotuloReal="valor real, como no app do cartão"
                comProvisoes={provisoes.length ? (fatura?.total ?? 0) + somaRestante(provisoes) : undefined}
                pedido={{ tipo: "despesa", mes, forma: id }}
                acao={
                  fatura ? (
                    <PagarFatura
                      cartaoId={id}
                      mes={mes}
                      nome={nome}
                      paga={fatura.situacao === "paga"}
                      atrasada={m.tempo === "passado"}
                      itens={m.itens.filter((i) => i.grupo === "cartao" && i.cartaoId === id && !i.realizado && !i.jaNoSaldoInicial).length}
                      total={fatura.total}
                    />
                  ) : null
                }
              >
                <Subgrupo titulo="Assinaturas" itens={doGrupo((i) => i.grupo === "cartao" && i.cartaoId === id && i.origem === "recorrente")} />
                <Excluidas itens={excluidas.filter((e) => e.cartaoId === id)} />
                <SubgrupoCompras itens={doGrupo((i) => i.grupo === "cartao" && i.cartaoId === id && i.origem !== "recorrente")} vazio="Nenhuma compra nesta fatura." />
                <SubgrupoProvisoes provisoes={provisoes.map(provisaoParaEdicao)} total={somaRestante(provisoes)} />
              </Bloco>
            );
          })}

          {m.itens.some((i) => i.grupo === "ajuste") ? (
            <Bloco id="ajustes" titulo="Ajustes" total={m.ajustes}>
              <Lista itens={doGrupo((i) => i.grupo === "ajuste")} vazio="" />
            </Bloco>
          ) : null}

        </div>

        <aside id="resumo" aria-label="Resumo do mês" className="scroll-mt-6 lg:order-2">
          <div className="bloco-saldo tema-floresta p-5 md:p-6 lg:sticky lg:top-6">
            <dl className="space-y-2 text-[0.9375rem]">
              <Linha rotulo="Saldo anterior" valor={m.saldoAnterior} suave />
              <Linha rotulo="Receitas" valor={m.receitas.total} />
              <Linha rotulo="Despesas" valor={despesas} />
              {m.totalProvisoes ? <Linha rotulo="inclui reservas" valor={m.totalProvisoes} italico recuo /> : null}
              {m.ajustes ? <Linha rotulo="Ajustes" valor={m.ajustes} /> : null}
            </dl>
            <dl className="traco-duplo mt-4 pt-4">
              <dt className="text-[0.6875rem] font-semibold tracking-[0.08em] uppercase opacity-70">Sobra no fim do mês</dt>
              <dd className={`titulo mt-1 flex items-center gap-2 text-[2.25rem] ${m.saldoFinal < 0 ? "text-[#ff8a80]" : ""}`}>
                {m.saldoFinal < 0 ? <TriangleAlert aria-label="Negativo" className="size-6 shrink-0" /> : null}
                <Dinheiro valor={m.saldoFinal} />
              </dd>
            </dl>
            {m.tempo !== "futuro" ? (
              <p className="mt-4 text-sm text-grafite">
                Só o que já foi pago e recebido: <span className="numero font-medium text-tinta">{formatarReais(m.saldoRealizado)}</span>. É
                o número que deve bater com o banco.
              </p>
            ) : null}
            {conferencia ? (
              <p className="mt-3 text-sm text-grafite">
                Conferido em {conferencia.data.split("-").reverse().slice(0, 2).join("/")}
                {conferencia.saldoBanco === conferencia.saldoEsperado ? ": bateu com o banco." : `: diferença de ${formatarReais(conferencia.saldoBanco - conferencia.saldoEsperado)}.`}
              </p>
            ) : null}
            {m.tempo !== "futuro" ? (
              <Link href="/painel/dinheiro/conferir" className="mt-3 inline-block text-sm font-semibold underline underline-offset-4">
                Conferir com o banco
              </Link>
            ) : null}
            <BotaoLancar pedido={{ mes }} rotulo="Lançar neste mês" variante="secundario" className="mt-5 w-full" />
          </div>
        </aside>
      </div>
    </div>
  );
}

function Bloco({
  id,
  titulo,
  subtitulo,
  total,
  comProvisoes,
  rotuloReal = "só o que já é real",
  pedido,
  acao,
  children,
}: {
  id: string;
  titulo: string;
  subtitulo?: string;
  total: number;
  /** Total somando o que resta das provisões. Quando existe, é o número principal; o real vem embaixo. */
  comProvisoes?: number;
  rotuloReal?: string;
  pedido?: PedidoPainel;
  acao?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <section id={id} aria-labelledby={`${id}-titulo`} className="superficie scroll-mt-6 p-5 md:p-6">
      <div className="flex flex-wrap items-end justify-between gap-3 border-b border-linha pb-3">
        <div>
          <h2 id={`${id}-titulo`} className="titulo text-[1.25rem]">
            {titulo}
          </h2>
          {subtitulo ? <p className="text-sm text-cinza">{subtitulo}</p> : null}
        </div>
        <div className="text-right">
          <p className="numero text-[1.25rem] font-bold">{formatarNumero(comProvisoes ?? total)}</p>
          {comProvisoes !== undefined ? (
            <p className="numero text-sm text-grafite">
              {rotuloReal}: <strong className="font-semibold text-tinta">{formatarNumero(total)}</strong>
            </p>
          ) : null}
        </div>
      </div>
      {acao ? <div className="mt-2 flex justify-end">{acao}</div> : null}
      <div className="mt-1 space-y-3">{children}</div>
      {pedido ? <BotaoLancar pedido={pedido} variante="acao" rotulo="Lançar" className="mt-2" /> : null}
    </section>
  );
}

/** Contas que se repetem, excluídas deste mês: ficam no bloco onde estariam, riscadas, com o Devolver. */
function Excluidas({ itens }: { itens: Excluida[] }) {
  if (!itens.length) return null;
  return (
    <ul aria-label="Excluídas deste mês" className="mt-1 divide-y divide-linha border-t border-dashed border-cinza-claro">
      {itens.map((e) => (
        <li key={e.recorrenteId} className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 py-2.5 text-cinza">
          <span className="min-w-0">
            <span className="line-through">{e.descricao}</span> <span className="numero line-through">{formatarNumero(e.valor)}</span>
            <span className="block text-sm">Excluída só deste mês: não conta no saldo.</span>
          </span>
          <Devolver recorrenteId={e.recorrenteId} mes={e.mes} descricao={e.descricao} />
        </li>
      ))}
    </ul>
  );
}

function Lista({ itens, vazio }: { itens: ItemVisivel[]; vazio: string }) {
  if (!itens.length) return vazio ? <p className="py-3 text-grafite">{vazio}</p> : null;
  return (
    <ul className="divide-y divide-linha">
      {itens.map((i) => (
        <Item key={i.id} item={i} />
      ))}
    </ul>
  );
}

function Subgrupo({ titulo, itens }: { titulo: string; itens: ItemVisivel[] }) {
  if (!itens.length) return null;
  return (
    <div>
      <h3 className="pt-3 text-[0.8125rem] font-semibold tracking-wide text-cinza">{titulo}</h3>
      <Lista itens={itens} vazio="" />
    </div>
  );
}

function SubgrupoCompras({ itens, vazio }: { itens: ItemVisivel[]; vazio: string }) {
  return (
    <div>
      <h3 className="pt-3 text-[0.8125rem] font-semibold tracking-wide text-cinza">Compras</h3>
      {itens.length ? (
        // A chave muda quando a lista muda no servidor (lançamento novo, exclusão), para a ordem local recomeçar dela.
        <ListaCompras key={itens.map((i) => i.id).join()} itens={itens} />
      ) : (
        <p className="py-2 text-grafite">{vazio}</p>
      )}
    </div>
  );
}

function SubgrupoProvisoes({ provisoes, total }: { provisoes: EdicaoProvisao[]; total: number }) {
  if (!provisoes.length) return null;
  return (
    <div className="rounded-cartao border border-dashed border-cinza px-3.5 pb-1">
      <h3 className="flex justify-between pt-2 text-sm font-medium text-grafite">
        <span>Reservas (estimativas, ainda não aconteceram)</span>
        <span className="numero italic">≈ {formatarNumero(total)}</span>
      </h3>
      <ListaProvisoes provisoes={provisoes} />
    </div>
  );
}

function Linha({
  rotulo,
  valor,
  suave = false,
  italico = false,
  recuo = false,
}: {
  rotulo: string;
  valor: number;
  suave?: boolean;
  italico?: boolean;
  recuo?: boolean;
}) {
  return (
    <div className={`flex justify-between gap-3 ${suave ? "text-cinza" : ""} ${italico ? "text-sm text-grafite italic" : ""} ${recuo ? "pl-3" : ""}`}>
      <dt>{rotulo}</dt>
      <dd className="numero">{formatarNumero(valor)}</dd>
    </div>
  );
}
