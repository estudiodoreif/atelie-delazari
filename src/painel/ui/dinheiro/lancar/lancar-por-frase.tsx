"use client";

import { compraPertoDoFechamento } from "@/painel/dinheiro/lib/fechamento";
import { FileText } from "@/painel/ui/dinheiro/simbolos";
import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import type { Aviso } from "@/painel/ui/dinheiro/avisos";
import { Botao, Campo, CampoDinheiro, Selecao } from "@/painel/ui/dinheiro/ui";
import { salvarDespesa, salvarReceita } from "@/painel/dinheiro/dados/acoes";
import { registrarFrase } from "@/painel/dinheiro/dados/acoes-eventos";
import { salvarCompraParcelada } from "@/painel/dinheiro/dados/acoes-parcelas";
import { provisoesParaAbater, type ProvisaoParaAbater } from "@/painel/dinheiro/dados/acoes-provisoes";
import { normalizarDescricao } from "@/painel/dinheiro/lib/categorias";
import { lerFrase, type FraseLida } from "@/painel/dinheiro/lib/frase";
import { formatarReais, nomeDoMes } from "@/painel/dinheiro/lib/formato";
import { compararMeses, escolherProvisaoParaAbater, type Mes } from "@/painel/dinheiro/motor";
import { sugerirCategoria } from "./categoria";
import { Icone } from "@/painel/ui/dinheiro/icone";
import { avisarTarefa, ouvirExemploDaFrase } from "@/painel/ui/dinheiro/orientacao/eventos";
import { usePainelLancar, type Ambiente } from "./contexto";
import { mesSugerido, situacaoSugerida } from "./form-despesa";
import { opcoesDeMes } from "./meses";

type Pedaco = "tipo" | "descricao" | "valor" | "forma" | "data" | "mes" | "categoria" | "provisao";

/** O que a pessoa corrigiu tocando num pedaço; vale por cima do que a frase disse. */
type Correcoes = {
  tipo?: FraseLida["tipo"];
  descricao?: string;
  valor?: number;
  parcelas?: number;
  valorEhParcela?: boolean;
  forma?: string;
  data?: string;
  mes?: Mes;
  categoriaId?: string;
  /** "" = não abater. */
  provisaoId?: string;
};

const ROTULO_TIPO = { despesa: "Despesa", receita: "Receita", pj: "Do ateliê" } as const;

function dataCurta(data: string, hoje: string): string {
  if (data === hoje) return "hoje";
  const ontem = new Date(`${hoje}T12:00:00Z`);
  ontem.setUTCDate(ontem.getUTCDate() - 1);
  if (data === ontem.toISOString().slice(0, 10)) return "ontem";
  return `${Number(data.slice(8, 10))}/${data.slice(5, 7)}`;
}

/**
 * Lançar por frase (item 3.2): "mercado 87,50 c6 ontem" vira uma prévia em pedaços que se podem tocar para corrigir.
 * O leitor é puro (src/lib/frase.ts); o resto vem do que o app já sabe: mês da fatura (RM49), categoria pelo histórico
 * e pela regra, forma usada da última vez com a mesma descrição e provisão a abater (RM46). Nunca salva sozinho: o
 * Lançar mostra um resumo, e só o Confirmar salva.
 */
export function LancarPorFrase({
  ambiente,
  aoSalvar,
  id = "frase",
  focar = false,
  aoAbrirFormulario,
}: {
  ambiente: Ambiente;
  aoSalvar: (texto: string, acao?: Aviso["acao"]) => void;
  id?: string;
  /** Dar foco ao abrir (só no computador; no celular o teclado cobriria a tela). */
  focar?: boolean;
  /** Antes de abrir o formulário completo (no Início do celular, o campo volta ao lugar). */
  aoAbrirFormulario?: () => void;
}) {
  const { abrir } = usePainelLancar();
  const [frase, setFrase] = useState("");
  const [correcoes, setCorrecoes] = useState<Correcoes>({});
  const [aberto, setAberto] = useState<Pedaco>();
  const [provisoes, setProvisoes] = useState<ProvisaoParaAbater[]>([]);
  const [erro, setErro] = useState<string>();
  /** Antes de salvar, um resumo para confirmar: o primeiro Lançar (ou Enter) pergunta; Confirmar salva. */
  const [confirmando, setConfirmando] = useState(false);
  const [salvando, iniciar] = useTransition();
  const campo = useRef<HTMLInputElement>(null);

  // Exemplos para tocar e experimentar, com o cartão de nome mais curto da pessoa.
  const exemplos = useMemo(() => {
    const curto = [...ambiente.cartoes].map((c) => c.nome.toLocaleLowerCase("pt-BR")).sort((a, b) => a.length - b.length)[0];
    return [`mercado 87,50 ${curto ?? "pix"} ontem`, `notebook 4000 10x ${curto ?? "no cartão"}`];
  }, [ambiente.cartoes]);
  // No Início, o tour fixa o exemplo da dica ("mercado 87,50") enquanto ensina a lançar.
  const [exemploDoTour, setExemploDoTour] = useState<string>();
  useEffect(() => (id === "inicio-frase" ? ouvirExemploDaFrase(setExemploDoTour) : undefined), [id]);

  useEffect(() => {
    if (focar) campo.current?.focus();
  }, [focar]);

  const lida = useMemo(() => lerFrase(frase, { hoje: ambiente.hoje, cartoes: ambiente.cartoes, clientesPJ: ambiente.clientesPJ }), [frase, ambiente]);
  const tipo = correcoes.tipo ?? lida.tipo;
  const despesa = tipo === "despesa";
  const descricao = correcoes.descricao ?? lida.descricao ?? "";
  const valor = correcoes.valor ?? lida.valor;
  const parcelas = despesa ? (correcoes.parcelas ?? lida.parcelas) : undefined;
  const valorEhParcela = correcoes.valorEhParcela ?? lida.valorEhParcela ?? false;
  const forma = correcoes.forma ?? lida.forma ?? ambiente.historicoFormas[normalizarDescricao(descricao)] ?? "debito";
  const cartao = ambiente.cartoes.find((c) => c.id === forma);
  const data = correcoes.data ?? lida.data;
  const mes: Mes = correcoes.mes ?? (despesa ? mesSugerido(forma, data, ambiente.cartoes) : data.slice(0, 7));
  const categoriaId = correcoes.categoriaId ?? sugerirCategoria(descricao, ambiente);
  const categoria = ambiente.categorias.find((c) => c.id === categoriaId);

  // Provisões do mês e da forma, para abater (RM46), como no formulário completo.
  useEffect(() => {
    if (!despesa || !frase.trim()) return;
    let ativo = true;
    provisoesParaAbater({ mes, forma }).then((lista) => {
      if (ativo) setProvisoes(lista);
    });
    return () => {
      ativo = false;
    };
  }, [despesa, mes, forma, frase]);
  const provisaoId = correcoes.provisaoId ?? escolherProvisaoParaAbater(provisoes, { descricao, categoriaId })?.id ?? "";
  const provisao = despesa ? provisoes.find((p) => p.id === provisaoId) : undefined;

  const falta: string[] = [];
  if (!valor) falta.push("o valor");
  if (!descricao && tipo !== "receita") falta.push(tipo === "pj" ? "o cliente" : "o que foi");
  const problema = lida.duasCompras
    ? "A frase parece ter duas compras. Lance uma de cada vez."
    : parcelas && !cartao
      ? "Compra parcelada só no cartão: diga qual cartão."
      : compararMeses(mes, ambiente.mesInicio) < 0
        ? "Esse mês é anterior ao início do seu uso do Dinheiro."
        : undefined;
  const pronta = Boolean(frase.trim()) && !falta.length && !problema;

  function corrigir(mudanca: Correcoes) {
    setConfirmando(false);
    setCorrecoes((c) => ({ ...c, ...mudanca }));
  }

  function limpar() {
    setFrase("");
    setCorrecoes({});
    setAberto(undefined);
    setErro(undefined);
    setConfirmando(false);
  }

  /** O primeiro Lançar: confere se a frase está completa e mostra o resumo para confirmar. */
  function pedirConfirmacao() {
    if (!pronta || !valor) {
      setErro(problema ?? (falta.length ? `Falta ${falta.join(" e ")}.` : undefined));
      return;
    }
    setAberto(undefined);
    setConfirmando(true);
  }

  function rascunho() {
    return {
      descricao: descricao || undefined,
      valor,
      forma: despesa ? forma : undefined,
      data,
      mes,
      categoriaId: despesa ? categoriaId : undefined,
      parcelas,
      valorEhParcela,
      estorno: lida.estorno,
    };
  }

  function salvar() {
    if (!pronta || !valor) {
      setErro(problema ?? (falta.length ? `Falta ${falta.join(" e ")}.` : undefined));
      return;
    }
    const corrigida = Object.keys(correcoes).length > 0;
    iniciar(async () => {
      let texto: string;
      if (tipo === "despesa" && parcelas && cartao) {
        const r = await salvarCompraParcelada({
          descricao,
          valor,
          tipoValor: valorEhParcela ? "parcela" : "total",
          parcelas,
          cartaoId: cartao.id,
          mesPrimeiraFatura: mes,
          categoriaId: categoriaId || null,
          data,
          abaterProvisoes: Boolean(provisao),
          origem: "frase",
        });
        if (!r.ok) return setErro(r.erro);
        texto = `${descricao} em ${parcelas}x lançado.`;
      } else if (tipo === "despesa") {
        const r = await salvarDespesa({
          descricao,
          valor,
          forma,
          mes,
          situacao: situacaoSugerida(mes, ambiente.mesAtual),
          estorno: lida.estorno,
          data,
          provisaoId: provisao?.id ?? null,
          categoriaId: categoriaId || null,
          origem: "frase",
        });
        if (!r.ok) return setErro(r.erro);
        texto = provisao ? `${descricao} lançado e abatido de ${provisao.nome}.` : `${descricao} lançado.`;
      } else {
        const r = await salvarReceita({
          tipo: tipo === "pj" ? "pj" : (lida.tipoReceita ?? "outras"),
          descricao: descricao || undefined,
          valor,
          mes,
          situacao: compararMeses(mes, ambiente.mesAtual) <= 0 ? "recebida" : "prevista",
        });
        if (!r.ok) return setErro(r.erro);
        texto = tipo === "pj" ? `Recebimento de ${descricao} lançado.` : "Receita lançada.";
      }
      registrarFrase(corrigida).catch(() => undefined);
      if (tipo === "despesa") avisarTarefa("despesa");
      limpar();
      aoSalvar(texto);
    });
  }

  // Os pedaços da prévia, na ordem em que a pessoa lê.
  const pedacos: { chave: Pedaco; rotulo: string; texto: string; falta?: boolean }[] = frase.trim()
    ? [
        { chave: "tipo", rotulo: "Tipo", texto: lida.estorno && despesa ? "Estorno" : ROTULO_TIPO[tipo] },
        {
          chave: "descricao",
          rotulo: tipo === "pj" ? "Cliente" : "Descrição",
          texto: descricao || (tipo === "receita" ? "sem descrição" : tipo === "pj" ? "qual cliente?" : "o que foi?"),
          falta: !descricao && tipo !== "receita",
        },
        {
          chave: "valor",
          rotulo: "Valor",
          texto: !valor
            ? "qual valor?"
            : parcelas
              ? valorEhParcela
                ? `${parcelas}x de ${formatarReais(valor)}`
                : `${formatarReais(valor)} em ${parcelas}x`
              : formatarReais(valor),
          falta: !valor,
        },
        ...(despesa
          ? [{ chave: "forma" as const, rotulo: "Forma", texto: cartao ? cartao.nome : forma === "fixa" ? "Conta fixa" : "Débito ou Pix" }]
          : []),
        { chave: "data", rotulo: "Data", texto: dataCurta(data, ambiente.hoje) },
        {
          chave: "mes",
          rotulo: "Mês",
          // Perto do fechamento, o banco às vezes põe a compra na fatura seguinte: tocar no pedaço deixa trocar.
          texto:
            cartao && despesa
              ? `fatura de ${nomeDoMes(mes).toLowerCase()}${compraPertoDoFechamento(data, cartao.diaFechamento) ? ", perto do fechamento" : ""}`
              : nomeDoMes(mes).toLowerCase(),
        },
        ...(despesa && categoria ? [{ chave: "categoria" as const, rotulo: "Categoria", texto: categoria.nome }] : []),
        ...(despesa && provisoes.length ? [{ chave: "provisao" as const, rotulo: "Reserva", texto: provisao ? `abate de ${provisao.nome}` : "não abate" }] : []),
      ]
    : [];

  const abrirFormulario = () => {
    aoAbrirFormulario?.();
    abrir(frase.trim() ? { tipo: despesa ? "despesa" : "receita", tipoReceita: tipo === "pj" ? "pj" : undefined, rascunho: rascunho() } : { tipo: "despesa" });
  };

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (confirmando) salvar();
        else pedirConfirmacao();
      }}
      // Esticado (no Início do computador, da altura do bloco escuro), o campo e os exemplos descem para o pé.
      className="flex flex-1 flex-col gap-3"
      noValidate
    >
      {/* 03/12/2026: a pergunta como título, o formulário a um toque ao lado; o campo branco com o Lançar escuro; e,
          enquanto está vazio, exemplos para tocar (no lugar da dica em texto miúdo). */}
      <div className="flex items-center justify-between gap-3">
        <label htmlFor={id} className="titulo text-lg leading-tight">
          O que você gastou?
        </label>
        {/* O formulário fica sempre a um toque: vazio, ou já preenchido com o que a frase entendeu. */}
        <button
          type="button"
          onClick={abrirFormulario}
          className="-mr-2 inline-flex min-h-9 shrink-0 items-center gap-1.5 rounded-[10px] px-3 text-sm font-medium text-cinza transition-colors hover:bg-papel hover:text-tinta"
        >
          <FileText aria-hidden className="size-4" />
          {frase.trim() ? "Abrir no formulário" : "Formulário"}
        </button>
      </div>
      <div className="mt-auto flex items-center gap-2 rounded-full bg-papel p-1.5 pl-4 ring-1 ring-linha transition-shadow focus-within:shadow-cartao focus-within:ring-2 focus-within:ring-tinta/25">
        <span className="shrink-0 text-cinza">
          <Icone nome="frase" />
        </span>
        <input
          ref={campo}
          id={id}
          value={frase}
          onChange={(e) => {
            setFrase(e.target.value);
            setErro(undefined);
            setConfirmando(false);
          }}
          placeholder={exemploDoTour ?? "o que foi e o valor"}
          autoComplete="off"
          enterKeyHint="send"
          aria-describedby={`${id}-dica`}
          className="block min-h-11 w-full min-w-0 bg-transparent text-base text-tinta outline-none placeholder:text-cinza"
        />
        <button
          type="submit"
          disabled={!frase.trim() || salvando}
          className="inline-flex min-h-11 shrink-0 items-center rounded-[10px] bg-floresta px-5 text-[0.9375rem] font-semibold text-papel transition-colors hover:bg-floresta/85 active:scale-[0.98] disabled:cursor-not-allowed disabled:bg-nevoa disabled:text-cinza"
        >
          {salvando ? "Lançando…" : "Lançar"}
        </button>
      </div>
      <p id={`${id}-dica`} className="sr-only">
        O que foi, o valor e, se quiser, o cartão e o dia. Abaixo aparece o que foi entendido; toque num pedaço para corrigir.
      </p>
      {!frase.trim() ? (
        // No celular, numa linha só que rola para o lado; no computador, quebram se precisar.
        <div className="-mx-4 flex items-center gap-1.5 overflow-x-auto px-4 [scrollbar-width:none] md:mx-0 md:flex-wrap md:px-0">
          <span className="mr-0.5 shrink-0 text-xs text-cinza">Experimente</span>
          {exemplos.map((ex) => (
            <button
              key={ex}
              type="button"
              onClick={() => {
                setFrase(ex);
                campo.current?.focus();
              }}
              className="min-h-8 shrink-0 rounded-[8px] bg-papel px-3 text-[0.8125rem] whitespace-nowrap text-tinta/80 ring-1 ring-linha transition-colors hover:text-tinta hover:ring-tinta/40"
            >
              {ex}
            </button>
          ))}
        </div>
      ) : null}

      {pedacos.length ? (
        <div aria-label="O que foi entendido" role="group" className="flex flex-wrap gap-1.5">
          {pedacos.map((p) => (
            <button
              key={p.chave}
              type="button"
              onClick={() => setAberto(aberto === p.chave ? undefined : p.chave)}
              aria-expanded={aberto === p.chave}
              aria-label={`${p.rotulo}: ${p.texto}. Tocar para corrigir.`}
              className={`min-h-9 rounded-[10px] border px-3 text-sm ${
                p.falta ? "border-negativo bg-negativo-fundo font-medium text-negativo" : aberto === p.chave ? "border-tinta bg-verde" : "border-linha hover:border-tinta"
              }`}
            >
              {p.texto}
            </button>
          ))}
        </div>
      ) : null}

      {aberto ? (
        <div className="space-y-3 rounded-[1.125rem] bg-nevoa p-3.5">
          {aberto === "tipo" ? (
            <Selecao id={`${id}-tipo`} rotulo="Tipo" value={tipo} onChange={(e) => corrigir({ tipo: e.target.value as FraseLida["tipo"] })}>
              <option value="despesa">Despesa</option>
              <option value="receita">Receita</option>
              <option value="pj">Do ateliê</option>
            </Selecao>
          ) : aberto === "descricao" ? (
            <Campo id={`${id}-descricao`} rotulo={tipo === "pj" ? "Cliente" : "Descrição"} value={descricao} onChange={(e) => corrigir({ descricao: e.target.value })} />
          ) : aberto === "valor" ? (
            <>
              <CampoDinheiro id={`${id}-valor`} rotulo={parcelas ? (valorEhParcela ? "Valor de cada parcela (R$)" : "Valor total (R$)") : "Valor (R$)"} valor={valor ?? null} aoMudar={(v) => corrigir({ valor: v ?? undefined })} />
              {despesa ? (
                <Campo
                  id={`${id}-parcelas`}
                  type="number"
                  inputMode="numeric"
                  min={1}
                  max={72}
                  rotulo="Parcelas (1 para à vista)"
                  value={parcelas ?? 1}
                  onChange={(e) => corrigir({ parcelas: Number(e.target.value) > 1 ? Number(e.target.value) : undefined })}
                  className="max-w-40"
                />
              ) : null}
            </>
          ) : aberto === "forma" ? (
            <Selecao id={`${id}-forma`} rotulo="Forma de pagamento" value={forma} onChange={(e) => corrigir({ forma: e.target.value, mes: undefined })}>
              <option value="debito">Débito ou Pix</option>
              <option value="fixa">Conta fixa (boleto)</option>
              {ambiente.cartoes.map((c) => (
                <option key={c.id} value={c.id}>
                  Cartão {c.nome}
                </option>
              ))}
            </Selecao>
          ) : aberto === "data" ? (
            <Campo id={`${id}-data`} type="date" rotulo="Data" value={data} onChange={(e) => /^\d{4}-\d{2}-\d{2}$/.test(e.target.value) && corrigir({ data: e.target.value, mes: undefined })} className="max-w-56" />
          ) : aberto === "mes" ? (
            <Selecao id={`${id}-mes`} rotulo={cartao && despesa ? "Fatura" : "Mês"} value={mes} onChange={(e) => corrigir({ mes: e.target.value })}>
              {opcoesDeMes(ambiente, mes).map((m) => (
                <option key={m} value={m}>
                  {nomeDoMes(m)} de {m.slice(0, 4)}
                </option>
              ))}
            </Selecao>
          ) : aberto === "categoria" ? (
            <Selecao id={`${id}-categoria`} rotulo="Categoria" value={categoriaId} onChange={(e) => corrigir({ categoriaId: e.target.value })}>
              {ambiente.categorias
                .filter((c) => !c.oculta || c.id === categoriaId)
                .map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.nome}
                  </option>
                ))}
            </Selecao>
          ) : (
            <Selecao id={`${id}-provisao`} rotulo="Abater de uma reserva" value={provisao?.id ?? ""} onChange={(e) => corrigir({ provisaoId: e.target.value })}>
              <option value="">Não abater</option>
              {provisoes.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.nome} (resta {formatarReais(p.restante)})
                </option>
              ))}
            </Selecao>
          )}
          <Botao type="button" variante="secundario" className="min-h-9 px-3 text-sm" onClick={() => setAberto(undefined)}>
            Pronto
          </Botao>
        </div>
      ) : null}

      {confirmando ? (
        // Nada é salvo sem esta confirmação; mudar a frase ou um pedaço fecha o resumo.
        <div role="alertdialog" aria-labelledby={`${id}-confirmar`} aria-describedby={`${id}-resumo`} className="rounded-[1.25rem] bg-verde-claro p-4">
          <p id={`${id}-confirmar`} className="font-semibold">
            {despesa ? (lida.estorno ? "Lançar este estorno?" : "Lançar este gasto?") : "Lançar esta receita?"}
          </p>
          <p id={`${id}-resumo`} className="mt-0.5 text-sm">
            {pedacos
              .filter((p) => p.chave !== "tipo")
              .map((p) => (p.chave === "categoria" ? `categoria ${p.texto}` : p.texto))
              .join(" · ")}
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            <Botao type="submit" carregando={salvando} autoFocus>
              Confirmar
            </Botao>
            <Botao
              type="button"
              variante="secundario"
              onClick={() => {
                setConfirmando(false);
                campo.current?.focus();
              }}
            >
              Corrigir
            </Botao>
          </div>
        </div>
      ) : null}

      {frase.trim() && (falta.length || problema || erro) ? (
        <p role="status" className="rounded-2xl bg-negativo-fundo px-4 py-3 text-sm font-medium text-negativo">
          {erro ?? problema ?? `Não entendi ${falta.join(" nem ")}. Escreva na frase ou toque no pedaço para preencher.`}
        </p>
      ) : null}

    </form>
  );
}
