"use client";

import { Check, Pencil, Plus, Trash2, TriangleAlert, X } from "@/painel/ui/dinheiro/simbolos";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { useAvisar } from "@/painel/ui/dinheiro/avisos";
import { Palco } from "@/painel/ui/dinheiro/onboarding/visual";
import { avisarTarefa, ouvirExemploDeSimulacao } from "@/painel/ui/dinheiro/orientacao/eventos";
import { Botao, BotaoAcao, Campo, CampoDinheiro, Selecao } from "@/painel/ui/dinheiro/ui";
import { salvarDespesa } from "@/painel/dinheiro/dados/acoes";
import { registrarAbertura } from "@/painel/dinheiro/dados/acoes-eventos";
import { salvarCompraParcelada } from "@/painel/dinheiro/dados/acoes-parcelas";
import { formatarNumero, formatarReais, mesCurto, mesLongo } from "@/painel/dinheiro/lib/formato";
import { lerFrase } from "@/painel/dinheiro/lib/frase";
import {
  calcularProjecao,
  compararMeses,
  gerarParcelas,
  livreParaGastar,
  mesDaFatura,
  simular,
  somarMeses,
  type DadosMotor,
  type ResultadoSimulacao,
  type Simulacao,
} from "@/painel/dinheiro/motor";
import { guardarCenario, lerCenario, type GastoSimulado } from "./estado";

type Cartao = { id: string; nome: string; diaFechamento: number | null; diaVencimento: number | null };

const MESES_A_FRENTE = 12;
const ID_EXEMPLO = "exemplo-do-tour";

/** O mês em que o gasto pesa: escolhido à mão, ou o da fatura (cartão) ou o da data (débito, boleto). */
function mesDoGasto(g: GastoSimulado, cartoes: Cartao[]): string {
  if (g.mesTocado) return g.mes;
  const cartao = cartoes.find((c) => c.id === g.forma);
  return cartao ? mesDaFatura(g.dataCompra, cartao.diaFechamento, cartao.diaVencimento) : g.dataCompra.slice(0, 7);
}

function paraSimulacao(g: GastoSimulado, cartoes: Cartao[]): Simulacao {
  const cartao = cartoes.find((c) => c.id === g.forma);
  return {
    descricao: g.descricao || "Gasto",
    valor: g.valor,
    forma: cartao ? { tipo: "cartao", cartaoId: cartao.id } : { tipo: g.forma === "fixa" ? "fixa" : "debito" },
    mes: mesDoGasto(g, cartoes),
    parcelas: cartao ? g.parcelas : 1,
  };
}

/** Uma frase vira um gasto do cenário (o mesmo leitor do campo do Início), ou uma mensagem do que falta. */
function gastoDaFrase(frase: string, hoje: string, cartoes: Cartao[]): GastoSimulado | string {
  const lida = lerFrase(frase, { hoje, cartoes: cartoes.map((c) => ({ id: c.id, nome: c.nome })) });
  if (lida.tipo !== "despesa") return "Aqui entram só gastos. Ex.: shopee 350 nubank.";
  if (!lida.valor) return "Falta o valor. Ex.: shopee 350.";
  const parcelas = lida.parcelas ?? 1;
  const cartao = lida.forma && lida.forma !== "debito" ? lida.forma : parcelas > 1 ? cartoes[0]?.id : undefined;
  if (parcelas > 1 && !cartao) return "Parcelado precisa de um cartão. Cadastre um em Cartões.";
  return {
    id: crypto.randomUUID(),
    descricao: lida.descricao ?? "Gasto",
    valor: lida.valorEhParcela ? lida.valor * parcelas : lida.valor,
    forma: cartao ?? "debito",
    parcelas: cartao ? parcelas : 1,
    dataCompra: lida.data,
    mes: lida.data.slice(0, 7),
    mesTocado: false,
    ligado: true,
  };
}

/**
 * T27: Simular como um cenário (RM33). A pessoa junta vários "e se" (umas compras, um parcelado, um mercado a mais),
 * liga e desliga cada um e vê o saldo de cada mês sem e com os ligados. Nada muda nos dados até "Lançar este", que
 * lança só aquele gasto (RM35). O cenário fica guardado neste navegador (faixa E16).
 */
export function Simulador({ dados, mesAtual, hoje, cartoes }: { dados: DadosMotor; mesAtual: string; hoje: string; cartoes: Cartao[] }) {
  const [gastos, setGastos] = useState<GastoSimulado[]>([]);
  const [carregado, setCarregado] = useState(false);
  /** O exemplo do tour, enquanto ninguém mexe nele: não fica guardado e não pode ser lançado. */
  const [exemplo, setExemplo] = useState(false);
  /** A pessoa mexeu no cenário nesta visita (para o registro de uso). */
  const [tocou, setTocou] = useState(false);
  const [confirmarDescarte, setConfirmarDescarte] = useState(false);

  // Retoma o cenário que ficou aberto (E16).
  useEffect(() => {
    const guardado = lerCenario();
    // eslint-disable-next-line react-hooks/set-state-in-effect -- leitura única do armazenamento do navegador
    if (guardado) setGastos(guardado.gastos);
    setCarregado(true);
  }, []);
  useEffect(() => {
    if (!carregado) return;
    const daPessoa = gastos.filter((g) => !(exemplo && g.id === ID_EXEMPLO));
    guardarCenario(daPessoa.length ? { gastos: daPessoa } : null);
  }, [gastos, carregado, exemplo]);

  // Tour: "Ver um exemplo" põe um celular de R$ 2.000 em 10x no primeiro cartão (ou à vista, sem cartão).
  useEffect(
    () =>
      ouvirExemploDeSimulacao(() => {
        const primeiro = cartoes[0];
        const celular: GastoSimulado = {
          id: ID_EXEMPLO,
          descricao: "Celular",
          valor: 200000,
          forma: primeiro?.id ?? "debito",
          parcelas: primeiro ? 10 : 1,
          dataCompra: hoje,
          mes: mesAtual,
          mesTocado: false,
          ligado: true,
        };
        setGastos((atuais) => [...atuais.filter((g) => g.id !== ID_EXEMPLO), celular]);
        setExemplo(true);
      }),
    [cartoes, hoje, mesAtual],
  );

  const opcoes = useMemo(() => {
    const ultimo = somarMeses(mesAtual, MESES_A_FRENTE - 1);
    return { mesAtual, quantidadeMeses: Math.max(1, compararMeses(ultimo, dados.mesInicio) + 1) };
  }, [mesAtual, dados.mesInicio]);
  // Um gasto antes do início do uso não entra na conta (o motor não aceita, RM44).
  const antesDoInicio = (g: GastoSimulado) => compararMeses(mesDoGasto(g, cartoes), dados.mesInicio) < 0;
  const ligados = gastos.filter((g) => g.ligado && g.valor > 0 && !antesDoInicio(g));
  const chaveDosLigados = JSON.stringify(ligados);

  const resultado = useMemo<ResultadoSimulacao | null>(() => {
    if (!ligados.length) return null;
    try {
      return simular(
        dados,
        ligados.map((g) => paraSimulacao(g, cartoes)),
        opcoes,
      );
    } catch {
      return null;
    }
  }, [dados, chaveDosLigados, cartoes, opcoes]); // eslint-disable-line react-hooks/exhaustive-deps
  const livreSem = useMemo(() => livreParaGastar(calcularProjecao(dados, opcoes), mesAtual), [dados, opcoes, mesAtual]);
  const livreCom = resultado ? livreParaGastar(resultado.projecaoCom, mesAtual) : null;

  // Tour: a primeira vez que o cenário mostra resultado, a tarefa "simular" está feita.
  const temResultado = Boolean(resultado);
  useEffect(() => {
    if (temResultado) avisarTarefa("simulacao");
  }, [temResultado]);
  // Registro de uso: só o cenário com gastos da pessoa conta, uma vez por visita (não o exemplo do tour).
  const registrou = useRef(false);
  useEffect(() => {
    if (!temResultado || !tocou || registrou.current) return;
    registrou.current = true;
    registrarAbertura("simulacao_aberta").catch(() => undefined);
  }, [temResultado, tocou]);

  const adicionar = (g: GastoSimulado) => {
    setTocou(true);
    setGastos((atuais) => [...atuais, g]);
  };
  const mudar = (id: string, parcial: Partial<GastoSimulado>) => {
    setTocou(true);
    if (id === ID_EXEMPLO) setExemplo(false);
    setGastos((atuais) => atuais.map((g) => (g.id === id ? { ...g, ...parcial } : g)));
  };
  const excluir = (id: string) => {
    if (id === ID_EXEMPLO) setExemplo(false);
    setGastos((atuais) => atuais.filter((g) => g.id !== id));
  };

  const meses = resultado?.meses.filter((m) => compararMeses(m.mes, mesAtual) >= 0) ?? [];
  // O acumulado: quanto o saldo de cada mês fica abaixo por causa do cenário. Cresce enquanto há parcela e, depois do
  // último gasto, fica parado no total (o dinheiro já saiu e não volta); a frase embaixo da tabela explica.
  const totalDoCenario = -(resultado?.meses.at(-1)?.diferenca ?? 0);
  const negativos = resultado?.mesesQueFicamNegativos ?? [];

  return (
    <div className="grid gap-4 md:gap-5 lg:grid-cols-[minmax(0,24rem)_minmax(0,1fr)]">
      <div className="superficie space-y-5 p-5 md:p-6" data-tour="simulador">
        <AdicionarGasto hoje={hoje} cartoes={cartoes} aoAdicionar={adicionar} />
        {gastos.length ? (
          <>
            <ul aria-label="Gastos do cenário" className="divide-y divide-linha border-t border-linha">
              {gastos.map((g) => (
                <LinhaDoGasto
                  key={g.id}
                  gasto={g}
                  cartoes={cartoes}
                  mesAtual={mesAtual}
                  ehExemplo={exemplo && g.id === ID_EXEMPLO}
                  foraDaConta={antesDoInicio(g)}
                  mes={mesDoGasto(g, cartoes)}
                  aoMudar={(parcial) => mudar(g.id, parcial)}
                  aoExcluir={() => excluir(g.id)}
                />
              ))}
            </ul>
            {confirmarDescarte ? (
              <div role="alertdialog" aria-label="Excluir a simulação" className="rounded-cartao bg-nevoa p-4">
                <p className="font-semibold">Excluir a simulação inteira?</p>
                <p className="text-sm text-grafite">
                  {gastos.length === 1 ? "O gasto sai daqui." : `Os ${gastos.length} gastos saem daqui.`} Nada do que você já lançou muda.
                </p>
                <div className="mt-3 flex gap-2">
                  <Botao
                    variante="perigo"
                    onClick={() => {
                      setGastos([]);
                      setExemplo(false);
                      setConfirmarDescarte(false);
                    }}
                  >
                    Excluir simulação
                  </Botao>
                  <Botao variante="secundario" onClick={() => setConfirmarDescarte(false)}>
                    Voltar
                  </Botao>
                </div>
              </div>
            ) : (
              <BotaoAcao perigo icone={Trash2} onClick={() => setConfirmarDescarte(true)}>
                Excluir simulação
              </BotaoAcao>
            )}
          </>
        ) : null}
      </div>

      <section aria-live="polite" aria-label="Resultado do cenário" data-tour="simulacao-resultado" className="superficie p-5 md:p-6">
        {!resultado ? (
          <div className="flex flex-col items-center gap-4 py-2 text-center">
            <Palco src="/ilustracoes/ob-cofrinho.webp" tamanho={150} />
            <p className="max-w-xs text-cinza">Adicione um gasto para ver o efeito em cada mês.</p>
          </div>
        ) : (
          <>
            <Veredito negativos={negativos} quantos={ligados.length} />
            {livreCom && !livreCom.negativo ? (
              <p className="mt-3 text-[0.9375rem]">
                Livre para gastar hoje com o cenário: <strong className="numero font-semibold">{formatarReais(livreCom.valor)}</strong>{" "}
                <span className="text-grafite">(sem ele, {formatarReais(livreSem.valor)})</span>
              </p>
            ) : null}
            {/* Cabe a 360 px: no celular, cabeçalhos curtos e texto um pouco menor, sem rolagem para o lado. */}
            <div className="mt-4">
              <table className="w-full text-sm md:text-[0.9375rem]">
                <caption className="sr-only">Saldo no fim de cada mês, sem e com o cenário, e quanto o saldo fica abaixo, acumulado</caption>
                <thead>
                  <tr className="border-b border-linha text-left text-sm text-cinza">
                    <th scope="col" className="py-2 font-medium">
                      Mês
                    </th>
                    <th scope="col" className="py-2 text-right font-medium">
                      Sem<span className="hidden md:inline"> o cenário</span>
                    </th>
                    <th scope="col" className="py-2 text-right font-medium">
                      Com<span className="hidden md:inline"> o cenário</span>
                    </th>
                    <th scope="col" className="py-2 text-right font-medium">
                      Acumulado
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {meses.map((m) => (
                    <tr key={m.mes} className="border-b border-linha last:border-b-0">
                      <th scope="row" className="py-2 text-left font-medium capitalize">
                        {mesCurto(m.mes)}
                      </th>
                      <td className="numero py-2 text-right text-cinza">{formatarNumero(m.saldoSem)}</td>
                      <td className={`numero py-2 text-right font-semibold ${m.saldoCom < 0 ? "text-negativo" : ""}`}>
                        {m.saldoCom < 0 ? <TriangleAlert aria-label="negativo" className="mr-1 inline size-3.5 align-[-2px]" /> : null}
                        {formatarNumero(m.saldoCom)}
                      </td>
                      <td className="numero py-2 text-right text-grafite">{m.diferenca ? formatarNumero(m.diferenca) : "–"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {totalDoCenario > 0 ? (
              <p className="mt-4 text-sm text-grafite">
                Cada mês começa com o que sobrou do anterior: o que sai num mês continua faltando nos seguintes. Depois do último gasto, o saldo
                fica <span className="numero">{formatarReais(totalDoCenario)}</span> abaixo, o total do cenário, sem sair mais nada.
              </p>
            ) : null}
            {exemplo ? <p className="mt-5 text-sm text-grafite">É só um exemplo. Troque pelos seus valores, ou tire e adicione os seus gastos.</p> : null}
          </>
        )}
      </section>
    </div>
  );
}

/** O campo de frase do cenário: cada frase vira um gasto ("shopee 350 nubank", "airbnb 1200 4x nubank em dezembro"). */
function AdicionarGasto({ hoje, cartoes, aoAdicionar }: { hoje: string; cartoes: Cartao[]; aoAdicionar: (g: GastoSimulado) => void }) {
  const [frase, setFrase] = useState("");
  const [erro, setErro] = useState<string>();
  const previa = frase.trim() ? gastoDaFrase(frase, hoje, cartoes) : undefined;
  const nomeDaForma = (forma: string) => cartoes.find((c) => c.id === forma)?.nome ?? (forma === "fixa" ? "Boleto" : "Débito ou Pix");

  return (
    <form
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        const gasto = gastoDaFrase(frase, hoje, cartoes);
        if (typeof gasto === "string") return setErro(gasto);
        aoAdicionar(gasto);
        setFrase("");
        setErro(undefined);
      }}
    >
      <label htmlFor="cenario-frase" className="block text-sm font-medium">
        E se eu gastar…
      </label>
      <div className="mt-1 flex gap-2">
        <input
          id="cenario-frase"
          value={frase}
          onChange={(e) => {
            setFrase(e.target.value);
            setErro(undefined);
          }}
          placeholder="shopee 350 nubank"
          autoComplete="off"
          enterKeyHint="done"
          aria-describedby="cenario-frase-dica"
          aria-invalid={erro ? true : undefined}
          className="block min-h-11 w-full min-w-0 border border-campo bg-papel px-3.5 text-base text-tinta placeholder:text-cinza hover:border-tinta focus:border-tinta rounded-[var(--raio)]"
        />
        <Botao type="submit" variante="secundario" disabled={!frase.trim()} className="shrink-0">
          Adicionar
        </Botao>
      </div>
      {erro ? (
        <p role="alert" className="mt-1.5 text-sm font-medium text-negativo">
          {erro}
        </p>
      ) : previa && typeof previa !== "string" ? (
        <p className="mt-1.5 text-sm text-grafite">
          {previa.descricao} · <span className="numero">{formatarReais(previa.valor)}</span>
          {previa.parcelas > 1 ? ` em ${previa.parcelas}x` : ""} · {nomeDaForma(previa.forma)} ·{" "}
          {cartoes.some((c) => c.id === previa.forma) ? `fatura de ${mesCurto(mesDoGasto(previa, cartoes))}` : mesCurto(mesDoGasto(previa, cartoes))}
        </p>
      ) : (
        <p id="cenario-frase-dica" className="mt-1.5 text-sm text-cinza">
          Um gasto por vez, numa frase. Ex.: airbnb 1200 4x nubank em dezembro.
        </p>
      )}
    </form>
  );
}

/** Uma linha do cenário: ligar ou desligar, editar, lançar de verdade (RM35) ou excluir. */
function LinhaDoGasto({
  gasto: g,
  cartoes,
  mesAtual,
  ehExemplo,
  foraDaConta,
  mes,
  aoMudar,
  aoExcluir,
}: {
  gasto: GastoSimulado;
  cartoes: Cartao[];
  mesAtual: string;
  ehExemplo: boolean;
  foraDaConta: boolean;
  mes: string;
  aoMudar: (parcial: Partial<GastoSimulado>) => void;
  aoExcluir: () => void;
}) {
  const avisar = useAvisar();
  const [editando, setEditando] = useState(false);
  const [confirmar, setConfirmar] = useState(false);
  const [lancando, iniciar] = useTransition();
  const cartao = cartoes.find((c) => c.id === g.forma);
  const parcelas = cartao ? g.parcelas : 1;
  const previa = parcelas > 1 && g.valor ? gerarParcelas({ valorTotal: g.valor }, parcelas, mes) : [];
  const forma = cartao ? cartao.nome : g.forma === "fixa" ? "Boleto" : "Débito ou Pix";
  const idCampo = `gasto-${g.id}`;

  function lancar() {
    iniciar(async () => {
      const data = /^\d{4}-\d{2}-\d{2}$/.test(g.dataCompra) ? g.dataCompra : undefined;
      const r =
        parcelas > 1
          ? await salvarCompraParcelada({ descricao: g.descricao || "Compra", valor: g.valor, tipoValor: "total", parcelas, cartaoId: g.forma, mesPrimeiraFatura: mes, data, origem: "simulacao" })
          : await salvarDespesa({
              descricao: g.descricao || "Compra",
              valor: g.valor,
              forma: g.forma,
              mes,
              situacao: compararMeses(mes, mesAtual) <= 0 ? "paga" : "prevista",
              data,
              origem: "simulacao",
            });
      if (!r.ok) {
        setConfirmar(false);
        return avisar({ texto: r.erro, tipo: "erro" });
      }
      aoExcluir();
      avisar({ texto: parcelas > 1 ? `${g.descricao} lançado: ${parcelas} parcelas.` : `${g.descricao} lançado.` });
    });
  }

  return (
    <li className="py-3">
      <div className="flex items-start gap-3">
        <input
          id={`${idCampo}-ligado`}
          type="checkbox"
          checked={g.ligado}
          onChange={(e) => aoMudar({ ligado: e.target.checked })}
          className="mt-0.5 size-5 shrink-0 accent-tinta"
        />
        <label htmlFor={`${idCampo}-ligado`} className={`min-w-0 flex-1 ${g.ligado ? "" : "text-cinza"}`}>
          <span className="block font-medium break-words">{g.descricao || "Gasto"}</span>
          <span className="block text-sm text-grafite">
            {parcelas > 1 ? `${parcelas}x de ${formatarReais(Math.floor(g.valor / parcelas))} · ` : ""}
            {forma} · {cartao ? `fatura de ${mesCurto(mes)}` : mesCurto(mes)}
            {g.ligado ? "" : " · fora da conta"}
          </span>
          {foraDaConta ? <span className="block text-sm font-medium text-atrasado">Antes do início do uso: não entra na conta.</span> : null}
          {!g.valor ? <span className="block text-sm font-medium text-atrasado">Sem valor: não entra na conta.</span> : null}
        </label>
        <span className={`numero shrink-0 font-semibold ${g.ligado ? "" : "text-cinza line-through"}`}>{formatarNumero(g.valor)}</span>
      </div>

      <div className="mt-2 flex flex-wrap gap-2 pl-8">
        <BotaoAcao icone={editando ? X : Pencil} aria-expanded={editando} onClick={() => setEditando(!editando)}>
          {editando ? "Fechar" : "Editar"}
        </BotaoAcao>
        {ehExemplo ? null : (
          <BotaoAcao icone={Plus} disabled={!g.valor || foraDaConta} aria-label={`Lançar ${g.descricao || "gasto"} de verdade`} onClick={() => setConfirmar(true)}>
            Lançar
          </BotaoAcao>
        )}
        {/* Só a lixeira, para caber numa linha; o nome inteiro fica para leitores de tela e no passar do mouse. */}
        <BotaoAcao
          perigo
          icone={Trash2}
          onClick={aoExcluir}
          aria-label={`Excluir ${g.descricao || "gasto"} da simulação`}
          title="Excluir da simulação"
          className="ml-auto"
        />
      </div>

      {confirmar ? (
        <div role="alertdialog" aria-label={`Lançar ${g.descricao}`} className="mt-3 ml-8 rounded-cartao bg-nevoa p-4">
          <p className="font-semibold">Lançar este gasto de verdade?</p>
          <p className="text-sm text-grafite">
            {parcelas > 1
              ? `Vai criar ${parcelas} parcelas no ${cartao?.nome}, de ${mesCurto(mes)} a ${mesCurto(previa.at(-1)!.mes)}.`
              : `Vai criar uma despesa de ${formatarReais(g.valor)} em ${mesLongo(mes)}.`}{" "}
            Os outros continuam simulados.
          </p>
          <div className="mt-3 flex gap-2">
            <Botao carregando={lancando} onClick={lancar}>
              Lançar
            </Botao>
            <Botao variante="secundario" onClick={() => setConfirmar(false)}>
              Voltar
            </Botao>
          </div>
        </div>
      ) : null}

      {editando ? (
        <div className="mt-3 space-y-4 pl-8">
          <Campo id={`${idCampo}-descricao`} rotulo="O que é" value={g.descricao} onChange={(e) => aoMudar({ descricao: e.target.value })} autoComplete="off" />
          <CampoDinheiro id={`${idCampo}-valor`} rotulo="Valor total (R$)" valor={g.valor || null} aoMudar={(valor) => aoMudar({ valor: valor ?? 0 })} />
          <Selecao id={`${idCampo}-forma`} rotulo="Como vai pagar" value={g.forma} onChange={(e) => aoMudar({ forma: e.target.value, mesTocado: false })}>
            <option value="debito">Débito ou Pix</option>
            <option value="fixa">Boleto</option>
            {cartoes.length ? (
              <optgroup label="Cartões">
                {cartoes.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.nome}
                  </option>
                ))}
              </optgroup>
            ) : null}
          </Selecao>
          {cartao ? (
            <Selecao id={`${idCampo}-parcelas`} rotulo="Parcelas" value={g.parcelas} onChange={(e) => aoMudar({ parcelas: Number(e.target.value) })}>
              <option value={1}>À vista</option>
              {Array.from({ length: 23 }, (_, i) => i + 2).map((n) => (
                <option key={n} value={n}>
                  {n}x{g.valor ? ` de ${formatarReais(Math.floor(g.valor / n))}` : ""}
                </option>
              ))}
            </Selecao>
          ) : null}
          <Campo
            id={`${idCampo}-data`}
            type="date"
            rotulo="Quando comprar"
            value={g.dataCompra}
            onChange={(e) => /^\d{4}-\d{2}-\d{2}$/.test(e.target.value) && aoMudar({ dataCompra: e.target.value, mesTocado: false })}
            className="max-w-56"
          />
          <p className="-mt-3 text-sm text-cinza">
            {cartao
              ? `${parcelas > 1 ? "A primeira parcela entra" : "Entra"} na fatura de ${mesLongo(mes)}${previa.length ? `; a última, em ${mesLongo(previa.at(-1)!.mes)}` : ""}.`
              : `Sai da conta em ${mesLongo(mes)}.`}
          </p>
        </div>
      ) : null}
    </li>
  );
}

function Veredito({ negativos, quantos }: { negativos: string[]; quantos: number }) {
  const oQue = quantos === 1 ? "este gasto" : `estes ${quantos} gastos`;
  if (!negativos.length) {
    return (
      <div className="flex items-center gap-3">
        <span className="grid size-10 place-items-center rounded-full bg-pago-fundo text-pago">
          <Check aria-hidden className="size-5" strokeWidth={2.5} />
        </span>
        <div>
          <p className="titulo text-[1.25rem]">Cabe</p>
          <p className="text-sm text-cinza">Nenhum mês fica negativo com {oQue}.</p>
        </div>
      </div>
    );
  }
  return (
    <div className="flex items-center gap-3">
      <span className="grid size-10 place-items-center rounded-full bg-negativo-fundo text-negativo">
        <TriangleAlert aria-hidden className="size-5" />
      </span>
      <div>
        <p className="text-[1.25rem] font-bold tracking-[-0.01em] text-negativo">Aperta em {mesLongo(negativos[0])}</p>
        <p className="text-sm text-cinza">
          {negativos.length === 1 ? "Esse mês fica negativo" : `${negativos.length} meses ficam negativos`} com {oQue}.{" "}
          <Link href={`/painel/dinheiro/mes/${negativos[0]}`} className="font-medium text-tinta underline underline-offset-4">
            Ver o mês
          </Link>
        </p>
      </div>
    </div>
  );
}
