"use client";

import { useEffect, useState, useTransition } from "react";
import { CalendarClock } from "@/painel/ui/dinheiro/simbolos";
import { useAvisar, type Aviso } from "@/painel/ui/dinheiro/avisos";
import { Botao, BotaoAcao, Campo, CampoDinheiro, Segmentado, Selecao } from "@/painel/ui/dinheiro/ui";
import { criarCartao, salvarDespesa } from "@/painel/dinheiro/dados/acoes";
import { salvarCompraParcelada } from "@/painel/dinheiro/dados/acoes-parcelas";
import { salvarRecorrente } from "@/painel/dinheiro/dados/acoes-recorrentes";
import { provisoesParaAbater, salvarProvisao, soltarDaProvisao, type ProvisaoParaAbater } from "@/painel/dinheiro/dados/acoes-provisoes";
import { formatarReais, mesCurto, mesLongo, nomeDoMes } from "@/painel/dinheiro/lib/formato";
import { compraPertoDoFechamento } from "@/painel/dinheiro/lib/fechamento";
import { compararMeses, escolherProvisaoParaAbater, gerarParcelas, mesDaFatura, somarMeses, type Mes } from "@/painel/dinheiro/motor";
import { avisarTarefa } from "@/painel/ui/dinheiro/orientacao/eventos";
import { SeletorCategoria, sugerirCategoria } from "./categoria";
import type { Ambiente, CartaoAmbiente, PedidoPainel } from "./contexto";
import { opcoesDeMes } from "./meses";
import { useFocoAutomatico } from "./foco";

const NOVO_CARTAO = "__novo";

/**
 * Despesa (M3), compra parcelada (M6) e provisão (M8) num formulário só.
 * Só descrição, valor e forma são obrigatórios; mês, situação e provisão vêm sugeridos.
 */
export function FormDespesa({
  ambiente,
  pedido,
  aoAlterar,
  aoSalvar,
  prefixo = "",
}: {
  ambiente: Ambiente;
  pedido: PedidoPainel;
  aoAlterar: () => void;
  /** A ação do aviso, quando houver (ex.: desfazer o abatimento). */
  aoSalvar: (texto: string, acao?: Aviso["acao"]) => void;
  /** Para ids únicos quando o formulário aparece fora do painel (o Lançar do Início). */
  prefixo?: string;
}) {
  const edicao = pedido.edicao?.origem === "lancamento" ? pedido.edicao : undefined;
  const [cartoes, setCartoes] = useState<CartaoAmbiente[]>(ambiente.cartoes);
  // Do lançar por frase (item 3.2), o formulário completo abre com o que já foi entendido.
  const rascunho = edicao ? undefined : pedido.rascunho;
  const [descricao, setDescricao] = useState(edicao?.descricao ?? rascunho?.descricao ?? "");
  const focoAutomatico = useFocoAutomatico();
  const [valor, setValor] = useState<number | null>(edicao ? Math.abs(edicao.valor) : (rascunho?.valor ?? null));
  const formaInicial = edicao?.forma ?? pedido.forma ?? rascunho?.forma ?? "debito";
  const [forma, setForma] = useState(formaInicial);
  // Data em todo gasto (item 2.1); padrão hoje em São Paulo. Lançamento antigo sem data continua sem: não se inventa.
  const [dataCompra, setDataCompra] = useState(edicao ? (edicao.data ?? "") : (rascunho?.data ?? ambiente.hoje));
  const dataValida = /^\d{4}-\d{2}-\d{2}$/.test(dataCompra) ? dataCompra : undefined;
  const [mes, setMes] = useState<Mes>(edicao?.mes ?? pedido.mes ?? rascunho?.mes ?? mesSugerido(formaInicial, rascunho?.data ?? ambiente.hoje, ambiente.cartoes));
  const [mesTocado, setMesTocado] = useState(Boolean(edicao || pedido.mes || rascunho?.mes));
  const [situacao, setSituacao] = useState(edicao?.situacao ?? situacaoSugerida(mes, ambiente.mesAtual));
  const [situacaoTocada, setSituacaoTocada] = useState(Boolean(edicao));
  const [estorno, setEstorno] = useState(edicao?.estorno ?? rascunho?.estorno ?? false);
  const [observacao, setObservacao] = useState(edicao?.observacao ?? "");
  const [nomeNovoCartao, setNomeNovoCartao] = useState("");
  const [parcelado, setParcelado] = useState((rascunho?.parcelas ?? 0) > 1);
  const [numParcelas, setNumParcelas] = useState(rascunho?.parcelas ?? 10);
  const [tipoValor, setTipoValor] = useState<"total" | "parcela">(rascunho?.valorEhParcela ? "parcela" : "total");
  const [comoProvisao, setComoProvisao] = useState(pedido.comoProvisao ?? false);
  const [repetir, setRepetir] = useState(false);
  /** "Repete todo mês": vira um gasto que se repete (recorrente) de um mês em diante, no bloco da forma escolhida. */
  const [repeteTodoMes, setRepeteTodoMes] = useState(false);
  const [semFim, setSemFim] = useState(true);
  const [ultimoMes, setUltimoMes] = useState<Mes>("");
  const [provisoes, setProvisoes] = useState<ProvisaoParaAbater[]>([]);
  const [provisaoId, setProvisaoId] = useState(edicao?.provisaoId ?? "");
  const [provisaoTocada, setProvisaoTocada] = useState(Boolean(edicao));
  const [abaterParcelas, setAbaterParcelas] = useState(true);
  const avisar = useAvisar();
  const [categoriaEscolhida, setCategoriaEscolhida] = useState<string | null>(edicao?.categoriaId ?? rascunho?.categoriaId ?? null);
  const [erros, setErros] = useState<Record<string, string>>({});
  const [erroGeral, setErroGeral] = useState<string>();
  const [salvando, iniciar] = useTransition();
  // M9: enquanto a pessoa não escolhe, a categoria acompanha a descrição.
  const categoriaId = categoriaEscolhida ?? sugerirCategoria(descricao, ambiente);

  const cartao = cartoes.find((c) => c.id === forma);
  const ehCartao = Boolean(cartao);
  const criandoCartao = forma === NOVO_CARTAO;
  const noCartao = ehCartao || criandoCartao;
  // M6: parcelar só no cartão e só ao lançar (editar um parcelamento é pelo próprio parcelamento).
  const podeParcelar = noCartao && !edicao && !comoProvisao;
  const emParcelas = podeParcelar && parcelado;
  const previa =
    emParcelas && valor ? gerarParcelas(tipoValor === "total" ? { valorTotal: valor } : { valorParcela: valor }, numParcelas, mes) : [];
  // Repetir todo mês: só ao lançar, sem parcelas nem provisão (parcelado e provisão têm a repetição própria).
  const podeRepetir = !edicao && !comoProvisao && !emParcelas;
  const repete = podeRepetir && repeteTodoMes;
  const podeAbater = !comoProvisao && !criandoCartao && !repete;

  // P05: provisões do mesmo mês e da mesma forma de pagamento, para abater o gasto real.
  useEffect(() => {
    if (!podeAbater) return;
    let ativo = true;
    provisoesParaAbater({ mes, forma }).then((lista) => {
      if (ativo) setProvisoes(lista);
    });
    return () => {
      ativo = false;
    };
  }, [mes, forma, podeAbater]);

  // RM46: até a pessoa escolher, vem marcada a provisão da categoria, a de nome parecido ou a geral do mês.
  const sugerida = provisaoTocada ? provisaoId : (escolherProvisaoParaAbater(provisoes, { descricao, categoriaId })?.id ?? "");
  const provisaoEscolhida = podeAbater && !emParcelas && provisoes.some((p) => p.id === sugerida) ? sugerida : "";
  // Parcelas: cada uma abate da provisão do cartão no mês da sua fatura; aqui só se mostra a do primeiro mês.
  const provisaoDaPrimeira = emParcelas ? escolherProvisaoParaAbater(provisoes, { descricao, categoriaId }) : undefined;

  function mudarMes(novo: Mes) {
    setMes(novo);
    if (!situacaoTocada) setSituacao(situacaoSugerida(novo, ambiente.mesAtual));
  }

  function mudarForma(nova: string) {
    setForma(nova);
    if (!mesTocado && dataValida) mudarMes(mesSugerido(nova, dataValida, cartoes));
  }

  function mudarData(nova: string) {
    setDataCompra(nova);
    if (!mesTocado && /^\d{4}-\d{2}-\d{2}$/.test(nova)) mudarMes(mesSugerido(forma, nova, cartoes));
  }

  function salvar(e: React.FormEvent) {
    e.preventDefault();
    const novos: Record<string, string> = {};
    if (!descricao.trim()) novos.descricao = "Preencha a descrição.";
    if (!valor) novos.valor = "Digite o valor.";
    if (criandoCartao && !nomeNovoCartao.trim()) novos.novoCartao = "Dê um nome ao cartão.";
    setErros(novos);
    setErroGeral(undefined);
    if (Object.keys(novos).length) {
      document.getElementById(`${prefixo}despesa-${Object.keys(novos)[0]}`)?.focus();
      return;
    }

    iniciar(async () => {
      let formaFinal = forma;
      if (criandoCartao) {
        const c = await criarCartao({ nome: nomeNovoCartao });
        if (!c.ok) {
          setErros({ novoCartao: c.campos?.nome ?? c.erro });
          return;
        }
        setCartoes((lista) => [...lista, c.dados]);
        setForma(c.dados.id);
        formaFinal = c.dados.id;
      }
      const falhou = (r: { ok: false; erro: string; campos?: Record<string, string> }) => {
        setErros(r.campos ?? {});
        setErroGeral(r.erro);
      };

      if (repete) {
        const r = await salvarRecorrente({
          natureza: "despesa",
          descricao,
          valor: valor!,
          forma: formaFinal,
          mesInicio: mes,
          mesFim: semFim ? undefined : ultimoMes || undefined,
          // O dia da data vira o dia de vencimento (aparece em "Esta semana" no Início).
          diaVencimento: dataValida ? Number(dataValida.slice(8, 10)) : null,
          categoriaId: categoriaId || null,
        });
        if (!r.ok) return falhou(r);
        avisarTarefa("despesa");
        return aoSalvar(`${descricao} repete todo mês a partir de ${nomeDoMes(mes).toLowerCase()}${semFim || !ultimoMes ? "" : ` até ${nomeDoMes(ultimoMes).toLowerCase()}`}.`);
      }
      if (comoProvisao) {
        const r = await salvarProvisao({ nome: descricao, estimado: valor!, mes, forma: formaFinal, repetir, deLancamentoId: edicao?.id, categoriaId: categoriaId || null });
        if (!r.ok) return falhou(r);
        if (!edicao) avisarTarefa("provisao");
        return aoSalvar(edicao ? "Agora é uma reserva: fica separada das compras." : "Reserva salva. Ela fica separada das compras.");
      }
      if (emParcelas) {
        const r = await salvarCompraParcelada({
          descricao,
          valor: valor!,
          tipoValor,
          parcelas: numParcelas,
          cartaoId: formaFinal,
          mesPrimeiraFatura: mes,
          categoriaId: categoriaId || null,
          data: dataValida,
          abaterProvisoes: Boolean(provisaoDaPrimeira) && abaterParcelas,
        });
        if (!r.ok) return falhou(r);
        avisarTarefa("despesa");
        const compraId = r.dados.id;
        return r.dados.abatidas
          ? aoSalvar(`Compra em ${numParcelas}x salva. ${r.dados.abatidas === 1 ? "1 parcela abatida" : `${r.dados.abatidas} parcelas abatidas`} das reservas do cartão.`, {
              rotulo: "Desfazer abatimento",
              executar: async () => {
                const d = await soltarDaProvisao({ origem: "compra", id: compraId });
                avisar(d.ok ? { texto: "As parcelas não abatem mais das reservas." } : { texto: d.erro, tipo: "erro" });
              },
            })
          : aoSalvar(`Compra em ${numParcelas}x salva. As parcelas já aparecem nas faturas.`);
      }
      const r = await salvarDespesa({
        id: edicao?.id,
        descricao,
        valor: valor!,
        forma: formaFinal,
        mes,
        situacao,
        estorno,
        observacao: observacao || undefined,
        data: dataValida,
        provisaoId: provisaoEscolhida || null,
        categoriaId: categoriaId || null,
      });
      if (!r.ok) return falhou(r);
      if (!edicao) avisarTarefa("despesa");
      const abatida = provisoes.find((p) => p.id === provisaoEscolhida);
      if (!abatida) return aoSalvar(edicao ? "Despesa atualizada." : "Despesa salva.");
      const id = r.dados.id;
      aoSalvar(`${edicao ? "Despesa atualizada" : "Despesa salva"} e abatida de ${abatida.nome}.`, {
        rotulo: "Desfazer abatimento",
        executar: async () => {
          const d = await soltarDaProvisao({ origem: "lancamento", id });
          avisar(d.ok ? { texto: `${descricao} não abate mais de ${abatida.nome}.` } : { texto: d.erro, tipo: "erro" });
        },
      });
    });
  }

  return (
    <form onSubmit={salvar} onChange={aoAlterar} className="space-y-5" noValidate>
      <CampoDinheiro
        grande
        id={`${prefixo}despesa-valor`}
        rotulo={
          comoProvisao
            ? "Valor estimado (R$)"
            : emParcelas
              ? tipoValor === "total"
                ? "Valor total da compra (R$)"
                : "Valor de cada parcela (R$)"
              : "Valor (R$)"
        }
        valor={valor}
        aoMudar={setValor}
        erro={erros.valor ?? erros.estimado}
      />
      <Campo
        id={`${prefixo}despesa-descricao`}
        rotulo="Descrição"
        value={descricao}
        onChange={(e) => setDescricao(e.target.value)}
        placeholder="Ex.: Mercado, Posto, Luz"
        autoComplete="off"
        autoFocus={focoAutomatico && !edicao && !prefixo}
        erro={erros.descricao ?? erros.nome}
      />
      <SeletorCategoria id={`${prefixo}despesa-categoria`} ambiente={ambiente} valor={categoriaId} aoMudar={setCategoriaEscolhida} erro={erros.categoria} />
      <Selecao id={`${prefixo}despesa-forma`} rotulo="Forma de pagamento" value={forma} onChange={(e) => mudarForma(e.target.value)} erro={erros.forma}>
        <option value="debito">Débito ou Pix</option>
        <option value="fixa">Conta fixa (boleto, débito automático)</option>
        {cartoes.length ? (
          <optgroup label="Cartões">
            {cartoes.map((c) => (
              <option key={c.id} value={c.id}>
                {c.nome}
              </option>
            ))}
          </optgroup>
        ) : null}
        <option value={NOVO_CARTAO}>Novo cartão…</option>
      </Selecao>
      {criandoCartao ? (
        <Campo
          id={`${prefixo}despesa-novoCartao`}
          rotulo="Nome do cartão"
          value={nomeNovoCartao}
          onChange={(e) => setNomeNovoCartao(e.target.value)}
          placeholder="Ex.: C6, Nubank"
          dica="O dia de fechamento do cartão fica em Configurações."
          erro={erros.novoCartao}
        />
      ) : null}

      <label className="flex min-h-11 cursor-pointer items-start gap-2 rounded-controle border border-linha p-3">
        <input type="checkbox" checked={comoProvisao} onChange={(e) => setComoProvisao(e.target.checked)} className="mt-1 size-4 accent-tinta" />
        <span>
          <span className="font-medium">Ainda não aconteceu: é uma estimativa (reserva)</span>
          <span className="block text-sm text-grafite">
            Para gastos certos de valor incerto, como mercado e gasolina. Fica separada das compras e não entra no valor real da fatura.
          </span>
        </span>
      </label>

      {podeParcelar ? (
        <div className="space-y-4 rounded-controle bg-nevoa p-4">
          <Segmentado
            nome={`${prefixo}despesa-parcelado`}
            legenda="Pagamento"
            valor={parcelado ? "parcelado" : "avista"}
            aoMudar={(v) => setParcelado(v === "parcelado")}
            opcoes={[
              { valor: "avista", rotulo: "À vista" },
              { valor: "parcelado", rotulo: "Parcelado" },
            ]}
          />
          {parcelado ? (
            <>
              <Selecao id={`${prefixo}despesa-parcelas`} rotulo="Número de parcelas" value={numParcelas} onChange={(e) => setNumParcelas(Number(e.target.value))} erro={erros.parcelas}>
                {Array.from({ length: 47 }, (_, i) => i + 2).map((n) => (
                  <option key={n} value={n}>
                    {n}x
                  </option>
                ))}
              </Selecao>
              <fieldset>
                <legend className="mb-1 text-sm font-medium">O valor digitado é</legend>
                <div className="flex flex-wrap gap-x-5">
                  {(
                    [
                      ["total", "O total da compra"],
                      ["parcela", "O valor de cada parcela"],
                    ] as const
                  ).map(([v, rotulo]) => (
                    <label key={v} className="flex min-h-11 cursor-pointer items-center gap-2">
                      <input type="radio" name="despesa-tipo-valor" checked={tipoValor === v} onChange={() => setTipoValor(v)} className="size-4 accent-tinta" />
                      {rotulo}
                    </label>
                  ))}
                </div>
              </fieldset>
              {previa.length ? (
                <p className="text-sm" aria-live="polite">
                  <strong className="font-semibold">
                    {previa.length}x de {formatarReais(previa.at(-1)!.valor)}
                  </strong>
                  {previa[0].valor !== previa.at(-1)!.valor ? <> (a primeira de {formatarReais(previa[0].valor)})</> : null}, de{" "}
                  {mesCurto(previa[0].mes)} a {mesCurto(previa.at(-1)!.mes)}. Total {formatarReais(previa.reduce((s, p) => s + p.valor, 0))}.
                </p>
              ) : null}
            </>
          ) : null}
        </div>
      ) : null}

      {!comoProvisao ? (
        <Campo
          id={`${prefixo}despesa-data`}
          type="date"
          rotulo={noCartao ? "Data da compra" : "Data"}
          value={dataCompra}
          onChange={(e) => mudarData(e.target.value)}
          className="max-w-56"
        />
      ) : null}

      <Selecao
        id={`${prefixo}despesa-mes`}
        rotulo={emParcelas ? "Fatura da primeira parcela" : noCartao ? "Fatura" : "Mês"}
        value={mes}
        onChange={(e) => {
          setMesTocado(true);
          mudarMes(e.target.value);
        }}
        erro={erros.mes}
      >
        {opcoesDeMes(ambiente, mes).map((m) => (
          <option key={m} value={m}>
            {noCartao ? `Fatura de ${mesLongo(m)}` : mesLongo(m)}
          </option>
        ))}
      </Selecao>
      {noCartao ? <p className="-mt-3 text-sm text-cinza">{explicarFatura(cartao, comoProvisao, mes)}</p> : null}
      {cartao && !comoProvisao && compraPertoDoFechamento(dataValida, cartao.diaFechamento) ? (
        <AvisoDeFechamento
          cartao={cartao.nome}
          diaFechamento={cartao.diaFechamento!}
          pelaData={mesSugerido(forma, dataValida!, cartoes)}
          mes={mes}
          aoMudar={(novo) => {
            setMesTocado(true);
            mudarMes(novo);
          }}
        />
      ) : null}

      {comoProvisao ? (
        <label className="flex min-h-11 cursor-pointer items-center gap-2">
          <input type="checkbox" checked={repetir} onChange={(e) => setRepetir(e.target.checked)} className="size-4 accent-tinta" />
          Repetir todo mês a partir deste
        </label>
      ) : null}

      {podeRepetir ? (
        <fieldset>
          <legend className="sr-only">Repetição</legend>
          <label className="flex min-h-11 cursor-pointer items-start gap-2">
            <input
              type="checkbox"
              checked={repeteTodoMes}
              onChange={(e) => {
                setRepeteTodoMes(e.target.checked);
                if (!ultimoMes) setUltimoMes(mes);
              }}
              className="mt-1 size-4 accent-tinta"
            />
            <span>
              <span className="font-medium">Repete todo mês</span>
              <span className="block text-sm text-grafite">
                {repeteTodoMes
                  ? `De ${mesLongo(mes)} em diante, ${noCartao ? "na fatura" : forma === "fixa" ? "no bloco Fixas" : "no bloco Débito"}. Quando acabar, é só parar de repetir a partir de um mês; os que já passaram ficam.`
                  : "Para o que se repete por um tempo, como uma parcela de carro ou um Pix mensal."}
              </span>
            </span>
          </label>
          {repeteTodoMes ? (
            <div className="mt-1 space-y-3 pl-6">
              <label className="flex min-h-11 cursor-pointer items-center gap-2">
                <input type="checkbox" checked={semFim} onChange={(e) => setSemFim(e.target.checked)} className="size-4 accent-tinta" />
                Sem data para acabar
              </label>
              {semFim ? null : (
                <Selecao
                  id={`${prefixo}despesa-ultimoMes`}
                  rotulo="Último mês"
                  value={ultimoMes && compararMeses(ultimoMes, mes) >= 0 ? ultimoMes : mes}
                  onChange={(e) => setUltimoMes(e.target.value)}
                  erro={erros.mesFim}
                >
                  {opcoesDeMes(ambiente)
                    .filter((m) => compararMeses(m, mes) >= 0)
                    .map((m) => (
                      <option key={m} value={m}>
                        {noCartao ? `Fatura de ${mesLongo(m)}` : mesLongo(m)}
                      </option>
                    ))}
                </Selecao>
              )}
            </div>
          ) : null}
        </fieldset>
      ) : null}

      {emParcelas && provisaoDaPrimeira ? (
        <label className="flex min-h-11 cursor-pointer items-start gap-2">
          <input type="checkbox" checked={abaterParcelas} onChange={(e) => setAbaterParcelas(e.target.checked)} className="mt-1 size-4 accent-tinta" />
          <span>
            <span className="font-medium">Abater cada parcela da reserva do cartão</span>
            <span className="block text-sm text-grafite">
              Em {nomeDoMes(mes).toLowerCase()}, de {provisaoDaPrimeira.nome}. Nos meses seguintes, da reserva de cada mês.
            </span>
          </span>
        </label>
      ) : null}

      {podeAbater && !emParcelas && provisoes.length ? (
        <Selecao
          id={`${prefixo}despesa-provisao`}
          rotulo="Abater de uma reserva"
          value={provisaoEscolhida}
          onChange={(e) => {
            setProvisaoTocada(true);
            setProvisaoId(e.target.value);
          }}
          erro={erros.provisao}
        >
          <option value="">Não abater</option>
          {provisoes.map((p) => (
            <option key={p.id} value={p.id}>
              {p.nome} (resta {formatarReais(p.restante)})
            </option>
          ))}
        </Selecao>
      ) : null}

      {comoProvisao || emParcelas || repete ? null : (
        <>
          {/* No cartão, a situação é da fatura (Fatura paga): o gasto segue a fatura em que cai. */}
          {noCartao ? null : (
            <fieldset>
              <legend className="mb-1 text-sm font-medium">Situação</legend>
              <div className="flex gap-5">
                {(["prevista", "paga"] as const).map((s) => (
                  <label key={s} className="flex min-h-11 cursor-pointer items-center gap-2">
                    <input
                      type="radio"
                      name={`${prefixo}despesa-situacao`}
                      checked={situacao === s}
                      onChange={() => {
                        setSituacao(s);
                        setSituacaoTocada(true);
                      }}
                      className="size-4 accent-tinta"
                    />
                    {s === "prevista" ? "Prevista" : "Paga"}
                  </label>
                ))}
              </div>
            </fieldset>
          )}

          <label className="flex min-h-11 cursor-pointer items-center gap-2">
            <input type="checkbox" checked={estorno} onChange={(e) => setEstorno(e.target.checked)} className="size-4 accent-tinta" />É um
            estorno (dinheiro devolvido)
          </label>

          <div>
            <label htmlFor={`${prefixo}despesa-observacao`} className="mb-1 block text-sm font-medium">
              Observação <span className="font-normal text-cinza">(opcional)</span>
            </label>
            <textarea
              id={`${prefixo}despesa-observacao`}
              value={observacao}
              onChange={(e) => setObservacao(e.target.value)}
              rows={2}
              className="block w-full rounded-controle border border-linha px-3 py-2 text-base hover:border-cinza focus:border-tinta"
            />
          </div>
        </>
      )}

      {erroGeral ? (
        <p role="alert" className="rounded-2xl bg-nevoa px-4 py-3 text-sm font-medium">
          {erroGeral}
        </p>
      ) : null}
      <Botao type="submit" carregando={salvando} className="w-full">
        {comoProvisao ? (edicao ? "Transformar em reserva" : "Salvar reserva") : edicao ? "Salvar alterações" : repete ? "Salvar e repetir todo mês" : "Salvar despesa"}
      </Botao>
    </form>
  );
}

/**
 * Compra no dia do fechamento ou até 2 dias antes: o banco às vezes só a processa depois, e ela cai na fatura
 * seguinte. O Planej continua pela data (RM49); o aviso oferece a fatura seguinte com um toque, e volta atrás.
 */
function AvisoDeFechamento({
  cartao,
  diaFechamento,
  pelaData,
  mes,
  aoMudar,
}: {
  cartao: string;
  diaFechamento: number;
  pelaData: Mes;
  mes: Mes;
  aoMudar: (mes: Mes) => void;
}) {
  const seguinte = somarMeses(pelaData, 1);
  const naSeguinte = mes === seguinte;
  if (mes !== pelaData && !naSeguinte) return null;
  return (
    <div role="note" className="-mt-1 flex gap-2.5 rounded-[1.125rem] bg-verde-claro p-3.5 text-sm">
      <CalendarClock aria-hidden className="mt-0.5 size-4 shrink-0" />
      <div className="min-w-0 space-y-2">
        <p>
          <span className="font-semibold">Compra perto do fechamento.</span> O {cartao} fecha dia {diaFechamento}, e o banco às vezes só processa
          compras destes dias depois disso.{" "}
          {naSeguinte
            ? `Vai na fatura de ${nomeDoMes(seguinte).toLowerCase()}.`
            : `Se ela aparecer na fatura de ${nomeDoMes(seguinte).toLowerCase()}, lance lá.`}
        </p>
        <BotaoAcao onClick={() => aoMudar(naSeguinte ? pelaData : seguinte)}>
          {naSeguinte ? `Voltar para a fatura de ${nomeDoMes(pelaData).toLowerCase()}` : `Lançar na fatura de ${nomeDoMes(seguinte).toLowerCase()}`}
        </BotaoAcao>
      </div>
    </div>
  );
}

/** Mês sugerido: no cartão, a fatura pela data da compra e pelo fechamento (RM49); na conta, o mês da data. */
export function mesSugerido(forma: string, dataCompra: string, cartoes: CartaoAmbiente[]): Mes {
  if (forma === "fixa" || forma === "debito") return dataCompra.slice(0, 7);
  const cartao = cartoes.find((c) => c.id === forma);
  return mesDaFatura(dataCompra, cartao?.diaFechamento, cartao?.diaVencimento);
}

function explicarFatura(cartao: CartaoAmbiente | undefined, comoProvisao: boolean, mes: Mes): string {
  if (comoProvisao) return `A reserva fica na fatura de ${nomeDoMes(mes).toLowerCase()}, separada das compras.`;
  if (!cartao) return "Cartão novo: a compra vai para a fatura do mês seguinte. Cadastre o dia de fechamento em Configurações.";
  if (!cartao.diaFechamento) {
    return `O ${cartao.nome} não tem dia de fechamento cadastrado, então a compra vai para a fatura do mês seguinte. Cadastre em Configurações para o app acertar sozinho.`;
  }
  return `O ${cartao.nome} fecha dia ${cartao.diaFechamento}: compras até esse dia entram na fatura que vence no mês.`;
}

/** M3: nasce "paga" no mês atual ou passado e "prevista" no futuro. */
export function situacaoSugerida(mes: Mes, mesAtual: Mes): "prevista" | "paga" {
  return compararMeses(mes, mesAtual) <= 0 ? "paga" : "prevista";
}

