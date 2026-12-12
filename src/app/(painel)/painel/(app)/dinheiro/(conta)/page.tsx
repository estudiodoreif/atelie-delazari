import { ArrowRight, ChevronRight, Clock, TriangleAlert } from "@/painel/ui/dinheiro/simbolos";
import type { Metadata } from "next";
import Link from "next/link";
import { PlaceTabs, PlaceTitleIcon } from "@/painel/ui/PlaceTabs";
import { Dinheiro } from "@/painel/ui/dinheiro/dinheiro";
import { Icone, QuadradoIcone } from "@/painel/ui/dinheiro/icone";
import { FraseDoInicio } from "@/painel/ui/dinheiro/inicio/frase-do-inicio";
import { BarraViva, NumeroVivo } from "@/painel/ui/dinheiro/inicio/numero-vivo";
import { CategoriasDoMes, type CategoriaDoMes, type GastoDaCategoria } from "@/painel/ui/dinheiro/inicio/categorias-do-mes";
import { edicaoDoItem } from "@/painel/ui/dinheiro/lancar/edicao";
import { Item } from "@/painel/ui/dinheiro/mes/item";
import { MiniLinha } from "@/painel/ui/dinheiro/investimentos/grafico";
import { Tendencia } from "@/painel/ui/dinheiro/tendencia";
import { despesasRecentes } from "@/painel/dinheiro/dados/busca";
import { carregarCarteira } from "@/painel/dinheiro/dados/investimentos";
import { LinhaEncontrada } from "@/painel/ui/dinheiro/busca/linha-encontrada";
import { carregarDadosMotor, carregarEdicoes, listarCartoes, listarCategorias, listarRecorrentes } from "@/painel/dinheiro/dados/leitura";
import { CATEGORIAS_FORA_DOS_GASTOS, COR_SEM_CATEGORIA, corDaCategoria } from "@/painel/dinheiro/lib/categorias";
import { Ajuda } from "@/painel/ui/dinheiro/ajuda";
import { exigirUsuario } from "@/painel/dinheiro/dados/sessao";
import { requireUser } from "@/painel/auth";
import type { Guia } from "@/painel/guia/conteudo";
import { dataDeHoje, diaDeHoje, diasQueFaltamNoMes, formatarNumero, formatarReais, formatarResumido, mesCurto, mesLongo, nomeDoMes, ultimoDiaDoMes } from "@/painel/dinheiro/lib/formato";
import { montarEstaSemana, rotuloDoVencimento, type LinhaDaSemana } from "@/painel/dinheiro/lib/semana";
import { calcularProjecao, compararMeses, livreParaGastar, livrePorDia, somarMeses, type MesProjetado } from "@/painel/dinheiro/motor";

export const metadata: Metadata = { title: "Início" };

const MESES_A_FRENTE = 11;

/**
 * Início de Finanças (v4, 09/12/2026, no desenho do resto do studio): o dia e o Olá com as abas; uma linha com três
 * cartões — o saldo na conta e o mês correndo, o livre para gastar (RM52) em azul, e o "O que você gastou?"; os
 * indicadores do mês em quadros; e, com o título fora do cartão como nas outras telas, esta semana, as últimas
 * despesas, os próximos 6 meses e para onde vai o dinheiro.
 */
export default async function PaginaInicio() {
  const usuario = await exigirUsuario();
  const metaCasa = ((await requireUser()).user as { guia?: Guia | null }).guia?.metaCasa ?? null;
  const hoje = dataDeHoje();
  const mesAtual = hoje.slice(0, 7);
  const [dados, categorias, cartoes, recorrentes, recentes, carteira] = await Promise.all([
    carregarDadosMotor(usuario.id),
    listarCategorias(usuario.id),
    listarCartoes(usuario.id),
    listarRecorrentes(usuario.id),
    despesasRecentes(usuario.id, hoje),
    carregarCarteira(usuario.id, hoje),
  ]);
  // Investimentos (29/11/2026): o total e o rendimento do mês, só para quem já tem algum.
  const investido = carteira.itens.some((i) => !i.arquivado) ? carteira.total : null;

  if (!dados) {
    return (
      <>
        <Cabecalho nome={usuario.nome} hoje={hoje} className="px-5 pt-5 pb-6 md:px-8 md:pt-8" />
        <div aria-hidden className="card mx-5 h-48 md:mx-8" />
      </>
    );
  }

  const ultimo = somarMeses(mesAtual, MESES_A_FRENTE);
  const projecao = calcularProjecao(dados, { mesAtual, quantidadeMeses: Math.max(1, compararMeses(ultimo, dados.mesInicio) + 1) });
  const atual = projecao.meses.find((m) => m.mes === mesAtual) ?? projecao.meses[0];
  // RM52: o número do dia. O "menor saldo" vira o "limitado por" do livre para gastar.
  const livre = livreParaGastar(projecao, mesAtual);
  const porDia = livrePorDia(livre.valor, diasQueFaltamNoMes(hoje));
  const reservadas = atual.provisoes.filter((p) => p.restante > 0).map((p) => p.nome.toLocaleLowerCase("pt-BR"));

  const contam = atual.itens.filter((i) => !i.jaNoSaldoInicial);
  const despesas = contam.filter((i) => i.grupo === "fixa" || i.grupo === "debito" || i.grupo === "cartao");
  // Esta semana: atrasados, o que vence nos próximos 7 dias e o resto do mês (no cartão, uma linha por fatura).
  const semana = montarEstaSemana({
    hoje,
    meses: projecao.meses,
    diaDoRecorrente: new Map(recorrentes.flatMap((r) => (r.diaVencimento ? [[r.id, r.diaVencimento] as const] : []))),
    diaDoCartao: new Map(cartoes.flatMap((c) => (c.diaVencimento ? [[c.id, c.diaVencimento] as const] : []))),
  });
  const edicoes = await carregarEdicoes(usuario.id, [...new Set(semana.linhas.flatMap((l) => (l.tipo === "item" ? [l.item.mes] : [])))]);

  // Gastos do mês por categoria: compras e contas reais e previstas; provisões e investimento ficam fora.
  const categoriaPorId = new Map(categorias.map((c) => [c.id, c]));
  const nomesCartoes = new Map(cartoes.map((c) => [c.id, c.nome]));
  const somaPorCategoria = new Map<string, number>();
  // Os gastos de cada categoria, para a lista que abre ao tocar numa delas.
  const gastosPorCategoria = new Map<string, GastoDaCategoria[]>();
  for (const i of despesas) {
    const c = i.categoriaId ? categoriaPorId.get(i.categoriaId) : undefined;
    if (c && CATEGORIAS_FORA_DOS_GASTOS.has(c.nome)) continue;
    const chave = c?.id ?? "sem";
    somaPorCategoria.set(chave, (somaPorCategoria.get(chave) ?? 0) + i.valor);
    const onde = i.grupo === "cartao" ? `Cartão ${nomesCartoes.get(i.cartaoId ?? "") ?? ""}`.trim() : i.grupo === "fixa" ? "Conta fixa" : "Débito ou Pix";
    gastosPorCategoria.set(chave, [
      ...(gastosPorCategoria.get(chave) ?? []),
      { id: i.id, descricao: i.descricao || "Sem descrição", valor: i.valor, realizado: i.realizado, onde, categoria: c?.nome ?? "Sem categoria", parcela: i.parcela },
    ]);
  }
  const ordenadas = [...somaPorCategoria.entries()].filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]);
  // As 4 maiores com nome; o resto, e o que não tem categoria, junto em "Outros e sem categoria".
  const maiores = ordenadas.filter(([id]) => id !== "sem").slice(0, 4);
  const resto = ordenadas.filter(([id]) => !maiores.some(([c]) => c === id));
  const porValor = (a: GastoDaCategoria, b: GastoDaCategoria) => b.valor - a.valor;
  const categoriasDoMes: CategoriaDoMes[] = [
    ...maiores.map(([id, valor]) => ({
      chave: id,
      nome: categoriaPorId.get(id)!.nome,
      valor,
      cor: corDaCategoria(categoriaPorId.get(id)!.cor),
      gastos: (gastosPorCategoria.get(id) ?? []).sort(porValor),
    })),
    ...(resto.length
      ? [
          {
            chave: "outros",
            nome: "Outros e sem categoria",
            valor: resto.reduce((s, [, v]) => s + v, 0),
            cor: COR_SEM_CATEGORIA,
            gastos: resto.flatMap(([id]) => gastosPorCategoria.get(id) ?? []).sort(porValor),
          },
        ]
      : []),
  ];
  const gastosDoMes = categoriasDoMes.reduce((soma, c) => soma + c.valor, 0);
  // O ateliê e a casa (12/12/2026): o mesmo dinheiro, olhado pelos dois lados. Entrou no ateliê = recebimentos
  // do ateliê (pedidos e vendas); gastos de cada lado = as despesas pelas categorias marcadas.
  const ladoDe = (i: (typeof despesas)[number]) => (i.categoriaId ? categoriaPorId.get(i.categoriaId)?.lado : undefined) ?? "casa";
  const foraDosGastos = (i: (typeof despesas)[number]) => {
    const c = i.categoriaId ? categoriaPorId.get(i.categoriaId) : undefined;
    return Boolean(c && CATEGORIAS_FORA_DOS_GASTOS.has(c.nome));
  };
  const atelie = {
    entrou: contam.filter((i) => i.origem === "recebimentoPJ").reduce((s, i) => s + i.valor, 0),
    aReceber: contam.filter((i) => i.origem === "recebimentoPJ" && !i.realizado).reduce((s, i) => s + i.valor, 0),
    gastou: despesas.filter((i) => ladoDe(i) === "atelie").reduce((s, i) => s + i.valor, 0),
  };
  const casaGastou = despesas.filter((i) => ladoDe(i) === "casa" && !foraDosGastos(i)).reduce((s, i) => s + i.valor, 0);
  const proximos = projecao.meses.filter((m) => compararMeses(m.mes, atual.mes) >= 0).slice(0, 6);
  const nomeMes = nomeDoMes(atual.mes).toLowerCase();

  return (
    <div className="space-y-8 px-5 pt-5 pb-12 md:px-8 md:pt-8">
      <Cabecalho nome={usuario.nome} hoje={hoje} />

      {/* O dia em três cartões: no computador lado a lado, da mesma altura; no celular, um embaixo do outro. */}
      <div className="grid gap-4 lg:grid-cols-3">
        {/* O saldo na conta (para conferir com o banco, princípio 5) e o mês correndo. */}
        <section aria-label="Na conta hoje" data-tour="resumo" className="card flex flex-col gap-6 p-5">
          <Link href="/painel/dinheiro/conferir" className="group block">
            <span className="flex items-center gap-2 text-[0.8125rem] text-cinza">
              <Icone nome="banco" tamanho={18} />
              {atual.saldoRealizado < 0 ? "Negativo na conta hoje" : "Na conta hoje"}
              <ChevronRight aria-hidden className="ml-auto size-5 opacity-50 transition-transform group-hover:translate-x-0.5" />
            </span>
            <span className={`titulo mt-3 flex items-center gap-2 text-[3.25rem] leading-none ${atual.saldoRealizado < 0 ? "text-negativo" : ""}`}>
              {atual.saldoRealizado < 0 ? <TriangleAlert aria-label="Negativo" className="size-8 shrink-0" /> : null}
              <Dinheiro valor={atual.saldoRealizado} />
            </span>
          </Link>
          <div className="mt-auto">
            <BarraDoMes hoje={hoje} mes={atual.mes} />
          </div>
        </section>

        {/* O livre para gastar (RM52), que reage a cada lançamento, no azul do studio. Com mês negativo, o aviso
            toma o lugar (E07). */}
        {livre.negativo ? (
          <section aria-label="Mês negativo" className="flex flex-col gap-3 rounded-[18px] border border-negativo/30 bg-negativo-fundo p-5 text-tinta">
            <p className="flex items-start gap-2 text-[0.8125rem] font-semibold text-negativo">
              <TriangleAlert aria-hidden className="size-5 shrink-0" />
              Nada livre para gastar à vista
            </p>
            <p className="titulo text-[2rem] leading-tight">
              {nomeDoMes(livre.negativo.mes)} fica negativo em <span className="numero">{formatarReais(-livre.negativo.saldo)}</span>
            </p>
            <div className="mt-auto flex flex-wrap gap-2">
              <Link href={`/painel/dinheiro/mes/${livre.negativo.mes}`} className="inline-flex min-h-10 items-center rounded-[10px] bg-tinta px-4 text-sm font-semibold text-papel hover:opacity-85">
                Abrir {nomeDoMes(livre.negativo.mes).toLowerCase()}
              </Link>
              <Link href="/painel/dinheiro/simular" className="inline-flex min-h-10 items-center rounded-[10px] bg-papel px-4 text-sm font-semibold ring-1 ring-linha hover:bg-nevoa">
                Simular
              </Link>
            </div>
          </section>
        ) : (
          <section aria-label="Livre para gastar hoje" data-tour="livre" className="bloco-acento flex flex-col gap-3 p-5">
            <span className="flex items-center gap-2 text-[0.8125rem] opacity-85">
              <Icone nome="moeda" tamanho={18} />
              Livre para gastar hoje
              <Ajuda titulo={<span className="sr-only">Livre para gastar</span>} rotulo="Como este número é calculado" className="ml-auto shrink-0" lado="fim">
                <p>
                  É quanto dá para gastar hoje, à vista, sem deixar nenhum dos próximos 12 meses no vermelho: o menor saldo entre eles.
                  {reservadas.length ? ` As reservas já estão descontadas: ${juntarNomes(reservadas).toLocaleLowerCase("pt-BR")}.` : ""} No cartão, a compra só
                  pesa a partir da fatura, então cabe um pouco mais.
                </p>
                {livre.mesLimite && livre.saldoLimite !== undefined && livre.mesLimite !== mesAtual ? (
                  <p className="mt-2">
                    Hoje quem limita é {nomeDoMes(livre.mesLimite).toLowerCase()}, quando sobram {formatarReais(livre.saldoLimite)}.
                  </p>
                ) : null}
              </Ajuda>
            </span>
            <span className="titulo relative block text-[3.25rem] leading-none">
              <NumeroVivo
                chave="livre"
                valor={livre.valor}
                anuncio="Livre para gastar hoje"
                selo="absolute -top-8 right-0 rounded-[8px] bg-[var(--on-accent)] px-2.5 py-1 font-sans text-sm leading-5 font-semibold text-[var(--accent)]"
              />
            </span>
            <span className="mt-auto block text-sm opacity-85">
              <span className="numero font-semibold">{formatarReais(porDia)}</span> por dia até {ultimoDiaDoMes(mesAtual)}
            </span>
            {livre.apertado && livre.mesLimite && livre.saldoLimite !== undefined ? (
              <p className="flex items-start gap-1.5 rounded-[10px] bg-white/12 px-3 py-2 text-sm font-medium">
                <TriangleAlert aria-hidden className="mt-0.5 size-4 shrink-0" />
                <span>
                  <Link href={`/painel/dinheiro/mes/${livre.mesLimite}`} className="underline underline-offset-4">
                    {nomeDoMes(livre.mesLimite)}
                  </Link>{" "}
                  fica apertado: sobram só <span className="numero">{formatarReais(livre.saldoLimite)}</span>
                </span>
              </p>
            ) : null}
          </section>
        )}

        {/* Perto do número: ao lançar, a pessoa vê o livre para gastar mudar (item 8). */}
        <FraseDoInicio className="h-full" />
      </div>

      {/* Os indicadores do mês em quadros (30/11/2026), como os do Hoje: a sobra, os gastos e, para quem investe, o
          investido e tudo somado. Cada um leva à tela que explica o número. */}
      <div className={`grid grid-cols-2 gap-4 ${investido ? "lg:grid-cols-4" : ""}`}>
        <Indicador
          href={`/painel/dinheiro/mes/${atual.mes}`}
          icone="grafico"
          rotulo={`Sobra no fim de ${nomeMes}`}
          valor={
            <span className={`flex items-center gap-1.5 ${atual.saldoFinal < 0 ? "text-negativo" : ""}`}>
              <NumeroVivo chave={`sobra-${atual.mes}`} valor={atual.saldoFinal} />
              <Tendencia atual={atual.saldoFinal} anterior={atual.saldoAnterior} className="[&_svg]:size-5" />
            </span>
          }
          nota={`${formatarResumido(atual.saldoAnterior)} em ${nomeDoMes(somarMeses(atual.mes, -1)).toLowerCase()}`}
        />
        <Indicador
          href="/painel/dinheiro/categorias"
          icone="carrinho"
          rotulo={`Gastos de ${nomeMes}`}
          valor={<span className="numero">{formatarReais(gastosDoMes)}</span>}
          nota={
            categoriasDoMes.length ? (
              <span aria-hidden className="mt-1 flex h-1.5 gap-0.5">
                {categoriasDoMes.map((c) => (
                  <span key={c.chave} className="min-w-1 rounded-full" style={{ flexGrow: c.valor, background: c.cor }} />
                ))}
              </span>
            ) : (
              "nada ainda"
            )
          }
        />
        {investido ? (
          <>
            <Indicador
              href="/painel/dinheiro/investimentos"
              icone="subir"
              rotulo="Investido"
              valor={<span className="numero">{formatarReais(investido.bruto)}</span>}
              nota={
                <span className="flex items-center justify-between gap-2">
                  <span className={`numero font-semibold ${investido.noMes > 0 ? "text-pago" : investido.noMes < 0 ? "text-negativo" : ""}`}>
                    {investido.noMes > 0 ? "+" : ""}
                    {formatarResumido(investido.noMes)} no mês
                  </span>
                  <MiniLinha valores={carteira.diario.slice(-30).map((d) => d.bruto)} className="h-5 w-12 shrink-0 text-pago" />
                </span>
              }
            />
            <Indicador
              href="/painel/dinheiro/investimentos"
              icone="moeda"
              rotulo="Tudo somado"
              valor={<span className="numero">{formatarReais(atual.saldoRealizado + investido.bruto)}</span>}
              nota="conta e investimentos"
            />
          </>
        ) : null}
      </div>

      <AtelieECasa nomeMes={nomeMes} atelie={atelie} casaGastou={casaGastou} metaCasa={metaCasa} />

      <div className="grid gap-x-6 gap-y-8 lg:grid-cols-2">
        <Secao
          id="titulo-semana"
          titulo="Esta semana"
          link={{ href: `/painel/dinheiro/mes/${atual.mes}`, rotulo: `Ver ${nomeMes}${semana.abertosNoMes ? ` (${semana.abertosNoMes})` : ""}` }}
        >
          {semana.temAcao ? null : (
            <p className="pt-3 pb-1 text-sm text-cinza">{semana.linhas.length ? `Nada vence nesta semana. Ainda falta pagar em ${nomeMes}:` : `Tudo de ${nomeMes} já está pago.`}</p>
          )}
          {semana.linhas.length ? (
            <ul className="divide-y divide-linha">
              {semana.linhas.map((linha) => (
                <LinhaDaSemanaNoInicio
                  key={linha.tipo === "item" ? `${linha.item.id}@${linha.item.mes}` : `fatura-${linha.cartaoId}@${linha.mes}`}
                  linha={linha}
                  hoje={hoje}
                  nomeCartao={linha.tipo === "fatura" ? nomesCartoes.get(linha.cartaoId) : undefined}
                  edicoes={edicoes.mapa}
                />
              ))}
            </ul>
          ) : null}
          {semana.atrasadosFora > 0 && semana.mesAtrasado ? (
            <Link
              href={`/painel/dinheiro/mes/${semana.mesAtrasado}`}
              className="mb-2 inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-atrasado underline underline-offset-4"
            >
              <Clock aria-hidden className="size-4" />
              Mais {semana.atrasadosFora} {semana.atrasadosFora === 1 ? "atrasado" : "atrasados"} em meses que já passaram
            </Link>
          ) : null}
        </Secao>

        {/* Ao lado de Esta semana: o que já saiu, de qualquer forma, para conferir se o gasto foi lançado. */}
        <Secao id="titulo-ultimas" titulo="Últimas despesas" link={{ href: "/painel/dinheiro/buscar", rotulo: "Buscar" }}>
          {recentes.length ? (
            <ul className="divide-y divide-linha">
              {recentes.map((e) => (
                <LinhaEncontrada key={e.chave} item={e} cartoes={Object.fromEntries(nomesCartoes)} categorias={Object.fromEntries(categorias.map((c) => [c.id, c.nome]))} />
              ))}
            </ul>
          ) : (
            <p className="py-3 text-sm text-cinza">Nenhuma despesa lançada ainda. As que você lançar aparecem aqui, da mais recente para a mais antiga.</p>
          )}
        </Secao>

        <Secao id="titulo-proximos" titulo="Próximos meses" link={{ href: "/painel/dinheiro/meses", rotulo: "Ver todos" }}>
          <div className="py-3">
            <BarrasDaSobra meses={proximos} />
          </div>
        </Secao>

        <Secao
          id="titulo-categorias"
          titulo="Para onde vai o dinheiro"
          link={{ href: "/painel/dinheiro/categorias", rotulo: "Categorias" }}
          ajuda={{
            rotulo: "O que entra nesta conta",
            texto: `Gastos de ${nomeMes}, inclusive os previstos. No cartão, conta a fatura do mês. Reservas e investimento ficam fora. Toque numa categoria para ver os gastos.`,
          }}
        >
          {categoriasDoMes.length ? (
            <div className="py-3">
              <CategoriasDoMes categorias={categoriasDoMes} mes={nomeMes} hrefMes={`/painel/dinheiro/mes/${atual.mes}`} />
            </div>
          ) : (
            <p className="py-3 text-sm text-cinza">Nenhum gasto neste mês ainda.</p>
          )}
        </Secao>
      </div>
    </div>
  );
}

/**
 * Uma linha de "Esta semana". Itens usam a linha do detalhe do mês (marcar como pago, editar); no cartão, a linha é
 * a fatura e leva a ela, onde se marca "Fatura paga" com Desfazer (RM50).
 */
function LinhaDaSemanaNoInicio({
  linha,
  hoje,
  nomeCartao,
  edicoes,
}: {
  linha: LinhaDaSemana;
  hoje: string;
  nomeCartao?: string;
  edicoes: Parameters<typeof edicaoDoItem>[1];
}) {
  const nota =
    linha.motivo === "vence" && linha.vence
      ? rotuloDoVencimento(linha.vence, hoje)
      : linha.motivo === "atrasado"
        ? `de ${nomeDoMes(linha.tipo === "item" ? linha.item.mes : linha.mes).toLowerCase()}`
        : undefined;

  if (linha.tipo === "fatura") {
    return (
      <li>
        <Link href={`/painel/dinheiro/mes/${linha.mes}#cartao-${linha.cartaoId}`} className="flex min-h-14 items-center gap-3 py-3">
          <QuadradoIcone nome="cartao" tom={linha.motivo === "atrasado" ? "atrasado" : "nevoa"} />
          <span className="min-w-0 flex-1">
            <span className="block font-medium">Fatura {nomeCartao ?? "do cartão"}</span>
            {nota ? <span className="block text-[0.8125rem] text-cinza">{nota}</span> : null}
          </span>
          <span className="flex shrink-0 flex-col items-end gap-1">
            <span className="numero font-semibold">{formatarNumero(linha.valor)}</span>
            {linha.motivo === "atrasado" ? (
              <span className="inline-flex min-h-7 items-center gap-1 rounded-[8px] bg-atrasado-fundo px-2.5 text-xs font-semibold text-atrasado">
                <Clock aria-hidden className="size-3.5" />
                Atrasada
              </span>
            ) : (
              <span className="inline-flex min-h-7 items-center gap-0.5 text-xs font-semibold text-cinza">
                Ver fatura <ArrowRight aria-hidden className="size-3.5" />
              </span>
            )}
          </span>
        </Link>
      </li>
    );
  }

  const i = linha.item;
  return (
    <Item
      item={{
        id: i.id,
        descricao: i.descricao,
        valor: i.valor,
        realizado: i.realizado,
        atrasado: linha.motivo === "atrasado",
        estorno: i.estorno,
        receita: i.grupo === "receita",
        recorrente: i.origem === "recorrente",
        parcela: i.parcela,
        jaNoSaldoInicial: false,
        edicao: edicaoDoItem(i, edicoes),
        nota,
      }}
    />
  );
}

/** Um quadro de indicador do Início, como os do Hoje: o ícone e o rótulo em cima, o número grande e uma nota. */
function Indicador({
  href,
  icone,
  rotulo,
  valor,
  nota,
}: {
  href: string;
  icone: Parameters<typeof Icone>[0]["nome"];
  rotulo: string;
  valor: React.ReactNode;
  nota?: React.ReactNode;
}) {
  return (
    <Link href={href} className="card group flex min-w-0 flex-col p-4 transition-colors hover:bg-[var(--hover)] sm:p-5">
      <span className="flex items-start gap-2 text-[0.8125rem] leading-snug text-cinza">
        <Icone nome={icone} tamanho={18} />
        <span className="line-clamp-2 min-w-0 flex-1">{rotulo}</span>
        <ChevronRight aria-hidden className="size-4 shrink-0 opacity-40 transition-opacity group-hover:opacity-100" />
      </span>
      <span className="titulo mt-4 block text-[2rem] leading-none md:text-[2.375rem]">{valor}</span>
      {nota ? <span className="mt-2 block text-xs text-cinza">{nota}</span> : null}
    </Link>
  );
}

/**
 * Seção do Início como as do resto do studio: o título pequeno e cinza fora do cartão, um "?" opcional com a
 * explicação, um link discreto à direita e o conteúdo num cartão branco.
 */
function Secao({
  id,
  titulo,
  link,
  ajuda,
  children,
}: {
  id: string;
  titulo: string;
  link?: { href: string; rotulo: string };
  ajuda?: { rotulo: string; texto: string };
  children: React.ReactNode;
}) {
  const h2 = (
    <h2 id={id} className="text-[0.8125rem] font-medium text-cinza">
      {titulo}
    </h2>
  );
  return (
    <section aria-labelledby={id} className="min-w-0">
      <div className="mb-2.5 flex min-h-6 items-center justify-between gap-3">
        {ajuda ? (
          <Ajuda titulo={h2} rotulo={ajuda.rotulo} className="min-w-0 flex-1">
            <p className="text-grafite">{ajuda.texto}</p>
          </Ajuda>
        ) : (
          h2
        )}
        {link ? (
          <Link href={link.href} className="inline-flex shrink-0 items-center gap-1 text-[0.8125rem] text-cinza hover:text-tinta">
            {link.rotulo} <ArrowRight aria-hidden className="size-4" />
          </Link>
        ) : null}
      </div>
      <div className="card px-4 md:px-5">{children}</div>
    </section>
  );
}

/**
 * Os próximos 6 meses em barras, só com a sobra no fim de cada um (tela inicial, item 6): o valor resumido em cima,
 * o mês embaixo, e tocar abre o mês. As barras saem do zero: negativas descem, hachuradas em vermelho e com alerta.
 * Os valores exatos ficam na tabela para o leitor de tela.
 */
function BarrasDaSobra({ meses }: { meses: MesProjetado[] }) {
  const maiorPositivo = Math.max(0, ...meses.map((m) => m.saldoFinal));
  const maiorNegativo = Math.max(0, ...meses.map((m) => -m.saldoFinal));
  const faixa = Math.max(1, maiorPositivo + maiorNegativo);
  // Onde fica o zero, em % da altura do gráfico a partir do topo.
  const zero = (maiorPositivo / faixa) * 100;
  return (
    <>
      {/* A tabela fica dentro de um div: uma <table> com sr-only ignora a largura de 1 px e alarga a página no celular. */}
      <div className="sr-only">
        <table>
          <caption>Sobra no fim de cada um dos próximos 6 meses, em reais</caption>
          <thead>
            <tr>
              <th scope="col">Mês</th>
              <th scope="col">Sobra</th>
            </tr>
          </thead>
          <tbody>
            {meses.map((m) => (
              <tr key={m.mes}>
                <th scope="row">{mesLongo(m.mes)}</th>
                <td>
                  {formatarReais(m.saldoFinal)}
                  {m.saldoFinal < 0 ? " (negativo)" : ""}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <ol aria-label="Abrir um mês" className="grid grid-cols-6">
        {meses.map((m) => {
          const negativo = m.saldoFinal < 0;
          const altura = (Math.abs(m.saldoFinal) / faixa) * 100;
          const estilo = negativo
            ? "rounded-b-lg border border-negativo bg-[repeating-linear-gradient(135deg,var(--negativo)_0_2px,transparent_2px_5px)]"
            : m.tempo === "atual"
              ? "rounded-t-[6px] bg-[var(--accent)]"
              : "rounded-t-[6px] bg-[var(--line)] transition-colors group-hover:bg-[var(--ink-faint)]";
          return (
            <li key={m.mes} className="min-w-0">
              <Link href={`/painel/dinheiro/mes/${m.mes}`} className="group flex flex-col items-center gap-1.5 rounded-[12px] pt-1 pb-1.5 hover:bg-[var(--hover)]">
                <span className={`numero inline-flex h-5 items-center gap-0.5 text-[0.6875rem] font-semibold whitespace-nowrap sm:text-[0.8125rem] ${negativo ? "text-negativo" : ""}`}>
                  {negativo ? <TriangleAlert aria-label="negativo" className="size-3 shrink-0" /> : null}
                  <NumeroVivo chave={`barra-${m.mes}`} valor={m.saldoFinal} formato="resumido" />
                  {/* O saldo anterior de um mês é o saldo final do mês de antes. No celular não cabe ao lado do valor. */}
                  {negativo ? null : (
                    <span className="hidden sm:contents">
                      <Tendencia atual={m.saldoFinal} anterior={m.saldoAnterior} className="[&_svg]:size-3" />
                    </span>
                  )}
                </span>
                <span aria-hidden className="relative block h-28 w-full lg:h-36">
                  <span className="absolute inset-x-0 h-px bg-linha" style={{ top: `${zero}%` }} />
                  {m.saldoFinal !== 0 ? (
                    <BarraViva
                      chave={`barra-posicao-${m.mes}`}
                      className={`absolute left-1/2 min-h-0.5 w-[min(2.25rem,58%)] -translate-x-1/2 ${estilo}`}
                      posicao={negativo ? { top: `${zero}%`, height: `${altura}%` } : { bottom: `${100 - zero}%`, height: `${altura}%` }}
                    />
                  ) : null}
                </span>
                <span className={`text-xs capitalize ${m.tempo === "atual" ? "font-semibold text-[var(--accent)]" : "text-cinza"}`}>{mesCurto(m.mes).split(" ")[0]}</span>
              </Link>
            </li>
          );
        })}
      </ol>
    </>
  );
}

/**
 * Topo do Início: a foto, o dia por extenso e o "Olá". No celular, a busca fica num botão redondo à direita
 * (no computador, ela está na barra lateral).
 */
function Cabecalho({ nome, hoje, className = "" }: { nome: string; hoje: string; className?: string }) {
  const primeiroNome = nome.trim().split(/\s+/)[0];
  return (
    <header className={className}>
      <div className="flex items-center gap-4">
        <PlaceTitleIcon />
        <div className="min-w-0 flex-1">
          <p className="text-[0.8125rem] text-cinza first-letter:uppercase">{diaDeHoje(hoje)}</p>
          <h1 className="titulo text-[2.5rem] leading-none md:text-[3.25rem]">{primeiroNome ? `Olá, ${primeiroNome}` : "Olá"}</h1>
        </div>
      </div>
      <PlaceTabs className="mt-6" />
    </header>
  );
}

/** O mês correndo: o nome, quantos dias faltam e uma barra em segmentos, um por semana. */
function BarraDoMes({ hoje, mes }: { hoje: string; mes: string }) {
  const faltam = diasQueFaltamNoMes(hoje);
  const dia = Number(hoje.slice(8, 10));
  const total = dia + faltam - 1;
  const segmentos = 6;
  const feitos = Math.max(1, Math.round((dia / total) * segmentos));
  return (
    <div>
      <p className="mb-2 flex justify-between text-xs text-cinza">
        <span className="capitalize">{nomeDoMes(mes).toLowerCase()}</span>
        <span>{faltam === 1 ? "último dia do mês" : `faltam ${faltam} dias`}</span>
      </p>
      <div role="progressbar" aria-label={`Dia ${dia} de ${total}`} aria-valuemin={1} aria-valuemax={total} aria-valuenow={dia} className="flex gap-1">
        {Array.from({ length: segmentos }, (_, i) => (
          <span key={i} className={`h-1.5 flex-1 rounded-full ${i < feitos ? "bg-[var(--accent)]" : "bg-[var(--line)]"}`} />
        ))}
      </div>
    </div>
  );
}

/** "mercado e gasolina", "mercado, gasolina e ração", "mercado, gasolina e mais 2". */
function juntarNomes(nomes: string[]): string {
  const lista = nomes.length > 3 ? [...nomes.slice(0, 2), `mais ${nomes.length - 2}`] : nomes;
  const texto = lista.length > 1 ? `${lista.slice(0, -1).join(", ")} e ${lista.at(-1)}` : lista[0];
  return texto.charAt(0).toLocaleUpperCase("pt-BR") + texto.slice(1);
}

/**
 * O ateliê e a casa no mês (12/12/2026, a primeira lição das Finanças): quanto o ateliê deu (o que entrou menos
 * o que ele gastou) e quanto a casa gastou. Tudo vive na mesma conta; separar o olhar é o que mostra se o
 * ateliê paga a casa ou se a casa está bancando o ateliê.
 */
function AtelieECasa({ nomeMes, atelie, casaGastou, metaCasa }: { nomeMes: string; atelie: { entrou: number; aReceber: number; gastou: number }; casaGastou: number; metaCasa: number | null }) {
  const deu = atelie.entrou - atelie.gastou;
  const diferenca = deu - casaGastou;
  const vazio = !atelie.entrou && !atelie.gastou && !casaGastou;
  return (
    <section aria-labelledby="titulo-atelie-casa" data-tour="atelie-casa" className="card p-5">
      <div className="flex items-center gap-2">
        <h2 id="titulo-atelie-casa" className="titulo text-[1.25rem]">
          O ateliê e a casa em {nomeMes}
        </h2>
        <Ajuda titulo={<span className="sr-only">O ateliê e a casa</span>} rotulo="Por que separar" className="ml-auto shrink-0" lado="fim">
          <p>
            O dinheiro é um só, mas tem dois donos: o ateliê, que precisa de madeira, ferramenta e frete para continuar, e a casa. Olhando separado, dá para ver se o
            ateliê paga a casa ou se a casa está bancando o ateliê. Cada categoria diz de que lado ela é; troque em Categorias.
          </p>
          <p className="mt-2">
            <Link href="/painel/dinheiro/aprender/separar" className="font-medium underline underline-offset-4">
              Ler a lição completa
            </Link>
          </p>
        </Ajuda>
      </div>
      {vazio ? (
        <p className="mt-2 text-sm text-cinza">
          Quando os pedidos forem confirmados e os gastos lançados, aqui aparece quanto o ateliê deu e quanto a casa gastou. Os pedidos entram sozinhos.
        </p>
      ) : (
        <>
          <dl className="mt-4 grid grid-cols-2 gap-4 md:grid-cols-4">
            <div>
              <dt className="text-[0.8125rem] text-cinza">Entrou no ateliê</dt>
              <dd className="numero mt-1 text-[1.25rem] font-semibold">{formatarReais(atelie.entrou)}</dd>
              {atelie.aReceber ? <dd className="text-[0.8125rem] text-cinza">{formatarReais(atelie.aReceber)} ainda a receber</dd> : null}
            </div>
            <div>
              <dt className="text-[0.8125rem] text-cinza">Gastos do ateliê</dt>
              <dd className="numero mt-1 text-[1.25rem] font-semibold">{formatarReais(atelie.gastou)}</dd>
            </div>
            <div>
              <dt className="text-[0.8125rem] text-cinza">O ateliê deu</dt>
              <dd className={`numero mt-1 text-[1.25rem] font-semibold ${deu < 0 ? "text-negativo" : ""}`}>{formatarReais(deu)}</dd>
            </div>
            <div>
              <dt className="text-[0.8125rem] text-cinza">A casa gastou</dt>
              <dd className="numero mt-1 text-[1.25rem] font-semibold">{formatarReais(casaGastou)}</dd>
            </div>
          </dl>
          {metaCasa ? (
            <div className="mt-4">
              <div className="flex items-baseline justify-between gap-3 text-[0.8125rem] text-cinza">
                <span>Meta da casa: {formatarReais(metaCasa)} por mês</span>
                <span className="numero">{Math.max(0, Math.round((deu / metaCasa) * 100))}% coberta pelo ateliê</span>
              </div>
              <div aria-hidden className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-nevoa">
                <div className={`h-full rounded-full ${deu >= metaCasa ? "bg-pago" : "bg-tinta"}`} style={{ width: `${Math.min(100, Math.max(0, (deu / metaCasa) * 100))}%` }} />
              </div>
            </div>
          ) : null}
          <p className={`mt-4 rounded-[10px] px-3 py-2 text-sm font-medium ${diferenca >= 0 ? "bg-pago-fundo" : "bg-negativo-fundo"}`}>
            {diferenca >= 0
              ? `O ateliê paga a casa neste mês e ainda sobram ${formatarReais(diferenca)}.`
              : `Neste mês a casa gasta ${formatarReais(-diferenca)} a mais do que o ateliê deu.`}
          </p>
        </>
      )}
    </section>
  );
}
