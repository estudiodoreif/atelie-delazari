"use client";

import { Pencil, Trash2 } from "@/painel/ui/dinheiro/simbolos";
import { useEffect, useMemo, useState, useTransition } from "react";
import { Botao, BotaoAcao, Campo, CampoDinheiro, Segmentado, Selecao } from "@/painel/ui/dinheiro/ui";
import { cancelarParcelamento, editarCompraParcelada, lerParcelamento } from "@/painel/dinheiro/dados/acoes-parcelas";
import { formatarReais, mesCurto, mesLongo } from "@/painel/dinheiro/lib/formato";
import { editarParcelamento, previaDaEdicao, type CompraParcelada } from "@/painel/dinheiro/motor";
import { SeletorCategoria, sugerirCategoria } from "./categoria";
import type { Ambiente, Edicao } from "./contexto";
import { useFocoAutomatico } from "./foco";
import { opcoesDeMes } from "./meses";

type Parcela = Extract<Edicao, { origem: "parcela" }>;

/**
 * P04: uma parcela de compra parcelada. Editar número de parcelas, valor (pelo total ou pela parcela), cartão, mês da
 * primeira fatura e descrição segue a RM51: pagas não mudam, e a prévia mostra antes de salvar o que muda. A categoria vale para a compra
 * toda e pode mudar sozinha. Cancelar segue a RM27.
 */
export function FormParcela({ parcela, ambiente, aoSalvar }: { parcela: Parcela; ambiente: Ambiente; aoSalvar: (texto: string) => void }) {
  const focoAutomatico = useFocoAutomatico();
  const [compra, setCompra] = useState<CompraParcelada>();
  const [editando, setEditando] = useState(false);
  const [descricao, setDescricao] = useState(parcela.descricao);
  const [quantidade, setQuantidade] = useState(String(parcela.total));
  const [tipoValor, setTipoValor] = useState<"total" | "parcela">("total");
  const [valor, setValor] = useState<number | null>(null);
  const [cartaoId, setCartaoId] = useState("");
  const [categoriaId, setCategoriaId] = useState("");
  /** Mês da fatura da primeira parcela que está no Planej; mudar leva todas juntas (RM51). */
  const [mesPrimeira, setMesPrimeira] = useState("");
  /** A categoria com que o formulário abriu (a da compra, ou a sugerida se ela não tem): mudar dela conta como alteração. */
  const [categoriaInicial, setCategoriaInicial] = useState("");
  const [confirmar, setConfirmar] = useState(false);
  const [erro, setErro] = useState<string>();
  const [pendente, iniciar] = useTransition();

  useEffect(() => {
    let ativo = true;
    lerParcelamento({ compraId: parcela.compraId }).then((r) => {
      if (!ativo || !r.ok) return;
      setCompra(r.dados);
      setValor(r.dados.parcelas.reduce((s, p) => s + p.valor, 0));
      setCartaoId(r.dados.cartaoId);
      setMesPrimeira(r.dados.parcelas.reduce((a, b) => (a.numero <= b.numero ? a : b)).mes);
      const categoria = r.dados.categoriaId ?? sugerirCategoria(r.dados.descricao, ambiente);
      setCategoriaId(categoria);
      setCategoriaInicial(categoria);
    });
    return () => {
      ativo = false;
    };
  }, [parcela.compraId]); // eslint-disable-line react-hooks/exhaustive-deps -- lê a compra uma vez ao abrir

  const temPaga = compra?.parcelas.some((p) => p.situacao === "paga" || p.jaNoSaldoInicial) ?? false;
  // Compra que começou antes do uso do Planej: as primeiras parcelas não estão aqui (RM44, RM51).
  const primeira = compra ? Math.min(...compra.parcelas.map((p) => p.numero)) : 1;
  const n = Number(quantidade);

  // A mesma conta do servidor, no navegador, para a prévia (o motor é puro).
  const resultado = useMemo(() => {
    if (!compra || !editando || valor === null || !Number.isInteger(n)) return undefined;
    return editarParcelamento(compra, {
      quantidade: n,
      valor: tipoValor === "total" ? { valorTotal: valor } : { valorParcela: valor },
      cartaoId,
      mesPrimeiraFatura: mesPrimeira || undefined,
    });
  }, [compra, editando, valor, n, tipoValor, cartaoId, mesPrimeira]);
  const previa = compra && resultado?.ok ? previaDaEdicao(compra, resultado.compra) : undefined;
  const mudouAlgo = Boolean(previa && (previa.mudadas > 0 || descricao.trim() !== compra?.descricao || categoriaId !== categoriaInicial));

  function trocarTipo(novo: "total" | "parcela") {
    if (!compra || novo === tipoValor) return;
    setTipoValor(novo);
    // Ao trocar, o campo mostra o valor atual no novo formato: o total ou o valor de uma parcela não paga.
    const aberta = compra.parcelas.find((p) => p.situacao !== "paga" && !p.jaNoSaldoInicial);
    setValor(novo === "total" ? compra.parcelas.reduce((s, p) => s + p.valor, 0) : (aberta?.valor ?? 0));
  }

  function salvar() {
    if (valor === null) return setErro("Digite o valor.");
    iniciar(async () => {
      const r = await editarCompraParcelada({
        compraId: parcela.compraId,
        descricao,
        quantidade: n,
        valor: { tipo: tipoValor, centavos: valor },
        cartaoId,
        categoriaId: categoriaId || undefined,
        mesPrimeiraFatura: mesPrimeira || undefined,
      });
      if (!r.ok) return setErro(r.erro);
      const { mudadas } = r.dados;
      aoSalvar(mudadas === 0 ? "Parcelamento atualizado." : mudadas === 1 ? "Parcelamento atualizado: 1 parcela mudou." : `Parcelamento atualizado: ${mudadas} parcelas mudaram.`);
    });
  }

  return (
    <div className="space-y-5">
      <div>
        <p className="text-lg font-semibold">{parcela.descricao}</p>
        <p className="text-grafite">
          Parcela <span className="numero">{`${parcela.numero}/${parcela.total}`}</span> de {formatarReais(parcela.valor)}, na fatura de{" "}
          {mesLongo(parcela.mes)}
          {parcela.realizado ? ", já paga" : ""}.
        </p>
      </div>

      {editando && compra ? (
        <div className="space-y-4 border-t border-linha pt-5">
          <Campo id="parcelamento-descricao" rotulo="Descrição" value={descricao} onChange={(e) => setDescricao(e.target.value)} autoFocus={focoAutomatico} />
          <SeletorCategoria id="parcelamento-categoria" ambiente={ambiente} valor={categoriaId} aoMudar={setCategoriaId} />
          <Campo
            id="parcelamento-quantidade"
            type="number"
            inputMode="numeric"
            min={1}
            max={72}
            rotulo="Número de parcelas"
            value={quantidade}
            onChange={(e) => setQuantidade(e.target.value)}
            className="max-w-40"
          />
          <Segmentado
            nome="parcelamento-tipo-valor"
            legenda="O valor é"
            valor={tipoValor}
            aoMudar={trocarTipo}
            opcoes={[
              { valor: "total", rotulo: "Total da compra" },
              { valor: "parcela", rotulo: "Valor da parcela" },
            ]}
          />
          <CampoDinheiro
            id="parcelamento-valor"
            rotulo={tipoValor === "total" ? "Total da compra (R$)" : "Valor de cada parcela não paga (R$)"}
            valor={valor}
            aoMudar={setValor}
          />
          {primeira > 1 && tipoValor === "total" ? (
            <p className="-mt-2 text-sm text-cinza">
              {primeira === 2 ? "A parcela 1 é" : `As parcelas 1 a ${primeira - 1} são`} de antes de você começar a usar o Dinheiro e
              {primeira === 2 ? " fica" : " ficam"} fora deste total.
            </p>
          ) : null}
          <Selecao
            id="parcelamento-cartao"
            rotulo="Cartão"
            value={cartaoId}
            onChange={(e) => setCartaoId(e.target.value)}
            disabled={temPaga}
          >
            {ambiente.cartoes.map((c) => (
              <option key={c.id} value={c.id}>
                {c.nome}
              </option>
            ))}
          </Selecao>
          <Selecao
            id="parcelamento-mes"
            rotulo={primeira > 1 ? `Fatura da parcela ${primeira}` : "Fatura da primeira parcela"}
            value={mesPrimeira}
            onChange={(e) => setMesPrimeira(e.target.value)}
            disabled={temPaga}
          >
            {opcoesDeMes(ambiente, mesPrimeira).map((m) => (
              <option key={m} value={m}>
                Fatura de {mesLongo(m)}
              </option>
            ))}
          </Selecao>
          {temPaga ? (
            <p className="-mt-2 text-sm text-cinza">Já há parcelas pagas: o cartão e os meses não mudam. Para mudar, cancele e lance de novo.</p>
          ) : (
            <p className="-mt-2 text-sm text-cinza">Caiu na fatura errada? Mude o mês, e as outras parcelas vão junto.</p>
          )}

          {resultado && !resultado.ok ? (
            <p role="alert" className="rounded-2xl bg-negativo-fundo px-4 py-3 text-sm font-medium text-negativo">
              {resultado.motivo}
            </p>
          ) : previa && previa.mudadas > 0 ? (
            <p role="status" className="rounded-2xl bg-verde-claro px-4 py-3 text-sm">
              Isso muda {previa.mudadas === 1 ? "1 parcela ainda não paga" : `${previa.mudadas} parcelas ainda não pagas`}
              {previa.valorAntes !== undefined && previa.valorDepois !== undefined && previa.valorAntes !== previa.valorDepois
                ? `: de ${formatarReais(previa.valorAntes)} para ${formatarReais(previa.valorDepois)} por parcela`
                : ""}
              {previa.primeiroMes && previa.ultimoMes
                ? previa.primeiroMes === previa.ultimoMes
                  ? `, em ${mesCurto(previa.primeiroMes)}`
                  : `, de ${mesCurto(previa.primeiroMes)} a ${mesCurto(previa.ultimoMes)}`
                : ""}
              .{previa.removidas ? ` ${previa.removidas === 1 ? "1 parcela sai" : `${previa.removidas} parcelas saem`}.` : ""} Total:{" "}
              {formatarReais(previa.totalDepois)}. As pagas não mudam.
            </p>
          ) : null}
          {erro ? (
            <p role="alert" className="rounded-2xl bg-nevoa px-4 py-3 text-sm font-medium">
              {erro}
            </p>
          ) : null}
          <div className="flex flex-wrap gap-2">
            <Botao onClick={salvar} carregando={pendente} disabled={!resultado?.ok || !mudouAlgo}>
              Salvar alterações
            </Botao>
            <Botao variante="secundario" onClick={() => setEditando(false)}>
              Voltar
            </Botao>
          </div>
        </div>
      ) : (
        <div className="flex flex-wrap gap-2">
          <Botao variante="secundario" onClick={() => setEditando(true)} disabled={!compra}>
            <Pencil aria-hidden className="size-4" />
            Editar parcelamento
          </Botao>
        </div>
      )}

      {editando ? null : confirmar ? (
        <div role="alertdialog" aria-labelledby="cancelar-titulo" className="rounded-controle border-2 border-negativo p-4">
          <p id="cancelar-titulo" className="font-medium">
            Cancelar as parcelas que ainda não foram pagas?
          </p>
          <p className="text-sm text-grafite">As já pagas continuam. Isso não tem desfazer.</p>
          <div className="mt-3 flex gap-2">
            <Botao
              variante="perigo"
              carregando={pendente}
              onClick={() =>
                iniciar(async () => {
                  const r = await cancelarParcelamento({ compraId: parcela.compraId });
                  if (!r.ok) return setErro(r.erro);
                  aoSalvar(r.dados.canceladas === 1 ? "1 parcela cancelada." : `${r.dados.canceladas} parcelas canceladas.`);
                })
              }
            >
              Cancelar parcelas
            </Botao>
            <Botao variante="secundario" onClick={() => setConfirmar(false)}>
              Voltar
            </Botao>
          </div>
        </div>
      ) : (
        <BotaoAcao perigo icone={Trash2} onClick={() => setConfirmar(true)}>
          Cancelar o parcelamento
        </BotaoAcao>
      )}
      {erro && !editando ? (
        <p role="alert" className="rounded-2xl bg-nevoa px-4 py-3 text-sm font-medium">
          {erro}
        </p>
      ) : null}
    </div>
  );
}
