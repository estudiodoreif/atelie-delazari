import { Check, Clock } from "@/painel/ui/dinheiro/simbolos";
import type { Metadata } from "next";
import Link from "next/link";
import { Dinheiro } from "@/painel/ui/dinheiro/dinheiro";
import { Icone } from "@/painel/ui/dinheiro/icone";
import { redirect } from "next/navigation";
import { EditarParcelamento } from "@/painel/ui/dinheiro/cartoes/editar-parcelamento";
import { NovoCartao } from "@/painel/ui/dinheiro/configuracoes/acoes";
import { LinhaCartao } from "@/painel/ui/dinheiro/configuracoes/cartao";
import { BotaoLancar } from "@/painel/ui/dinheiro/lancar/botao-lancar";
import { CabecalhoPagina } from "@/painel/ui/dinheiro/pagina";
import { carregarDadosMotor, listarCartoes } from "@/painel/dinheiro/dados/leitura";
import { exigirUsuario } from "@/painel/dinheiro/dados/sessao";
import { dataDeHoje, formatarReais, mesCurto, mesDeHoje, mesLongo, nomeDoMes } from "@/painel/dinheiro/lib/formato";
import { resumirParcelamentos } from "@/painel/dinheiro/lib/parcelamentos";
import { INICIO_APP } from "@/painel/dinheiro/lib/rotas";
import { calcularProjecao, compararMeses, mesDaFatura, somarMeses, type Mes, type MesProjetado } from "@/painel/dinheiro/motor";

export const metadata: Metadata = { title: "Cartões" };

/**
 * T23: para cada cartão, a fatura aberta (a que recebe as compras de hoje) e a próxima; abaixo, as compras
 * parceladas ativas, da que termina antes para a que termina depois, e as concluídas recolhidas.
 */
export default async function PaginaCartoes() {
  const usuario = await exigirUsuario();
  const [dados, todos] = await Promise.all([carregarDadosMotor(usuario.id), listarCartoes(usuario.id)]);
  if (!dados) redirect(INICIO_APP);
  const cartoes = todos.filter((c) => !c.arquivado);
  const mesAtual = mesDeHoje();
  const hoje = dataDeHoje();
  const nomeCartao = new Map(todos.map((c) => [c.id, c.nome]));
  const resumo = resumirParcelamentos(dados.comprasParceladas);

  const abertas = new Map(cartoes.map((c) => [c.id, mesDaFatura(hoje, c.diaFechamento, c.diaVencimento)]));
  const ultimoNecessario = [...abertas.values(), mesAtual].map((m) => somarMeses(m, 1)).sort().at(-1)!;
  const projecao =
    compararMeses(ultimoNecessario, dados.mesInicio) >= 0
      ? calcularProjecao(dados, { mesAtual, quantidadeMeses: compararMeses(ultimoNecessario, dados.mesInicio) + 1 })
      : undefined;
  const mesProjetado = new Map<Mes, MesProjetado>((projecao?.meses ?? []).map((m) => [m.mes, m]));

  return (
    <>
      <CabecalhoPagina titulo="Cartões" subtitulo="As faturas que vêm aí e o que ainda falta pagar em parcelas." />
      <div className="space-y-8 px-4 pb-10 md:px-8">
        {resumo.ativos.length ? (
          <section aria-label="Resumo das parcelas" className="bloco-saldo relative overflow-hidden p-6 pr-32 md:p-7 md:pr-44">
            {/* A mão sobe da borda de baixo do bloco, que esconde o corte do braço. */}
            {/* eslint-disable-next-line @next/next/no-img-element -- recorte local pequeno */}
            <img src="/ilustracoes/recorte-mao-cartao.webp" alt="" className="pointer-events-none absolute right-4 bottom-0 w-24 md:right-8 md:w-28" />
            <a href="#parcelamentos" className="block">
              <span className="block text-[0.6875rem] font-semibold tracking-[0.08em] uppercase opacity-70">Falta pagar em parcelas</span>
              <span className="titulo mt-1 block text-[2.5rem] md:text-[3rem]">
                <Dinheiro valor={resumo.faltaPagar} />
              </span>
            </a>
            {resumo.livreEm ? (
              <p className="mt-2 text-[0.9375rem] opacity-85">
                Livre de parcelas em <strong className="font-semibold">{mesLongo(resumo.livreEm)}</strong>, se não entrar parcela nova.
              </p>
            ) : null}
          </section>
        ) : null}

        <section aria-labelledby="titulo-cartoes" className="space-y-4">
          <h2 id="titulo-cartoes" className="titulo text-[1.25rem]">
            Faturas
          </h2>
          {cartoes.length ? (
            <ul className="grid gap-4 md:grid-cols-2">
              {cartoes.map((c) => {
                const aberta = abertas.get(c.id)!;
                return (
                  <li key={c.id} className="superficie space-y-4 p-4">
                    {/* O cartão em si: verde, com o nome e os dias, como um cartão de plástico. */}
                    <div className="relative flex min-h-28 flex-col justify-between overflow-hidden rounded-[1.25rem] bg-verde p-4 text-tinta">
                      <span aria-hidden className="absolute -right-8 -bottom-10 size-32 rounded-full bg-[#032602]/10" />
                      <span aria-hidden className="absolute right-10 -bottom-14 size-28 rounded-full bg-[#032602]/10" />
                      <div className="relative flex items-center justify-between gap-3">
                        <h3 className="text-lg font-semibold">{c.nome}</h3>
                        <Icone nome="cartao" mono />
                      </div>
                      <p className="relative text-sm">
                        {c.diaFechamento ? `fecha dia ${c.diaFechamento}` : "fechamento não informado"}
                        {c.diaVencimento ? ` · vence dia ${c.diaVencimento}` : ""}
                      </p>
                    </div>
                    <dl className="grid grid-cols-2 gap-3">
                      {[aberta, somarMeses(aberta, 1)].map((mes, i) => (
                        <Fatura key={mes} cartaoId={c.id} mes={mes} rotulo={i === 0 ? "Aberta" : "Próxima"} m={mesProjetado.get(mes)} mesAtual={mesAtual} />
                      ))}
                    </dl>
                    <BotaoLancar pedido={{ tipo: "despesa", forma: c.id }} rotulo="Lançar compra" variante="secundario" className="w-full" />
                  </li>
                );
              })}
            </ul>
          ) : (
            <div className="superficie space-y-3 p-5">
              <p className="text-grafite">Nenhum cartão ainda. Cadastre os cartões que você usa para as faturas aparecerem nos meses certos.</p>
              <a href="#seus-cartoes" className="inline-flex min-h-11 items-center bg-tinta px-5 font-medium text-papel rounded-[10px]">
                Adicionar cartão
              </a>
            </div>
          )}
        </section>

        <section id="parcelamentos" aria-labelledby="titulo-parcelamentos" className="scroll-mt-6 space-y-4">
          <h2 id="titulo-parcelamentos" className="titulo text-[1.25rem]">
            Parcelamentos
          </h2>
          {resumo.ativos.length ? (
            <ul className="superficie divide-y divide-linha">
              {resumo.ativos.map(({ compra, proxima, faltaPagar, ultimoMes }) => (
                <li key={compra.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 p-4 md:px-5">
                  {/* Celular: a descrição ocupa a linha; valores e Editar vão embaixo. */}
                  <div className="min-w-0 basis-full sm:basis-0 sm:flex-1">
                    <p className="font-semibold">
                      {compra.descricao}{" "}
                      {proxima ? <span className="numero font-normal text-cinza">{`${proxima.numero}/${proxima.total}`}</span> : null}
                    </p>
                    <p className="text-sm text-grafite">
                      {nomeCartao.get(compra.cartaoId) ?? "Cartão"} · última em {mesCurto(ultimoMes)}
                    </p>
                  </div>
                  <dl className="grid flex-1 grid-cols-2 gap-x-5 text-sm sm:flex-none sm:text-right">
                    <div>
                      <dt className="text-grafite">Parcela</dt>
                      <dd className="numero font-medium">{proxima ? formatarReais(proxima.valor) : "–"}</dd>
                    </div>
                    <div>
                      <dt className="text-grafite">Falta</dt>
                      <dd className="numero font-medium">{formatarReais(faltaPagar)}</dd>
                    </div>
                  </dl>
                  {proxima ? (
                    <EditarParcelamento
                      descricao={compra.descricao}
                      edicao={{
                        origem: "parcela",
                        compraId: compra.id,
                        numero: proxima.numero,
                        total: proxima.total,
                        mes: proxima.mes,
                        descricao: compra.descricao,
                        valor: proxima.valor,
                        realizado: false,
                      }}
                    />
                  ) : null}
                </li>
              ))}
            </ul>
          ) : (
            <div className="superficie space-y-3 p-5">
              <p className="text-grafite">Nenhuma compra parcelada ativa. Para parcelar, lance uma compra no cartão e escolha em quantas vezes.</p>
              {cartoes.length ? <BotaoLancar pedido={{ tipo: "despesa", forma: cartoes[0].id }} rotulo="Lançar compra no cartão" variante="secundario" /> : null}
            </div>
          )}
          {resumo.concluidos.length ? (
            <details className="superficie p-4 md:px-5">
              <summary className="cursor-pointer font-medium">
                {resumo.concluidos.length === 1 ? "1 parcelamento concluído" : `${resumo.concluidos.length} parcelamentos concluídos`}
              </summary>
              <ul className="mt-2 divide-y divide-linha text-sm">
                {resumo.concluidos.map(({ compra, ultimoMes }) => (
                  <li key={compra.id} className="flex justify-between gap-3 py-2">
                    <span>
                      {compra.descricao} <span className="text-cinza">· {nomeCartao.get(compra.cartaoId) ?? "Cartão"}</span>
                    </span>
                    <span className="text-grafite">terminou em {mesCurto(ultimoMes)}</span>
                  </li>
                ))}
              </ul>
            </details>
          ) : null}
        </section>

        {/* T44: os cartões ficam num lugar só. Nome, fechamento, vencimento e arquivar; e o cartão novo. */}
        <section id="seus-cartoes" aria-labelledby="titulo-seus-cartoes" className="scroll-mt-6 space-y-4">
          <h2 id="titulo-seus-cartoes" className="titulo text-[1.25rem]">
            Seus cartões
          </h2>
          <div className="superficie p-5">
            {todos.length ? (
              <ul className="divide-y divide-linha">
                {todos.map((c) => (
                  <LinhaCartao key={c.id} cartao={c} />
                ))}
              </ul>
            ) : (
              <p className="text-grafite">Nenhum cartão ainda. Adicione os cartões que você usa para as faturas aparecerem na projeção.</p>
            )}
            <NovoCartao />
          </div>
        </section>
      </div>
    </>
  );
}

/** Uma fatura de um cartão num mês: valor, situação (com texto) e link para a fatura no mês. */
function Fatura({ cartaoId, mes, rotulo, m, mesAtual }: { cartaoId: string; mes: Mes; rotulo: string; m?: MesProjetado; mesAtual: Mes }) {
  const fatura = m?.faturas.find((f) => f.cartaoId === cartaoId);
  const paga = fatura?.situacao === "paga";
  const atrasada = !paga && compararMeses(mes, mesAtual) < 0 && Boolean(fatura);
  return (
    <div className="rounded-[1.125rem] bg-nevoa p-3.5">
      <dt className="text-sm text-grafite">
        {rotulo}: <span className="capitalize">{nomeDoMes(mes).toLowerCase()}</span>
      </dt>
      <dd className="numero mt-1 text-lg font-semibold">{formatarReais(fatura?.total ?? 0)}</dd>
      <dd className="mt-1 flex flex-wrap items-center justify-between gap-2 text-sm">
        <span className={`inline-flex items-center gap-1 ${paga ? "text-pago" : atrasada ? "text-atrasado" : "text-grafite"}`}>
          {paga ? <Check aria-hidden className="size-3.5" /> : atrasada ? <Clock aria-hidden className="size-3.5" /> : null}
          {paga ? "Paga" : atrasada ? "Atrasada" : "Prevista"}
        </span>
        <Link href={`/painel/dinheiro/mes/${mes}#cartao-${cartaoId}`} className="inline-flex items-center gap-0.5 font-semibold">
          Abrir <Icone nome="direita" tamanho={16} />
        </Link>
      </dd>
    </div>
  );
}
