"use client";

import { useState, useTransition } from "react";
import { CalendarX2, Trash2 } from "@/painel/ui/dinheiro/simbolos";
import { Botao, BotaoAcao, CampoDinheiro } from "@/painel/ui/dinheiro/ui";
import { alterarOcorrencia, excluirDaquiEmDiante, removerOcorrencia } from "@/painel/dinheiro/dados/acoes-recorrentes";
import { mesLongo, nomeDoMes } from "@/painel/dinheiro/lib/formato";
import type { Edicao } from "./contexto";
import { useFocoAutomatico } from "./foco";

type Ocorrencia = Extract<Edicao, { origem: "recorrente" }>;

/** P03: mudar o valor de uma conta fixa só neste mês ou deste mês em diante. */
export function FormOcorrencia({ ocorrencia, aoAlterar, aoSalvar }: { ocorrencia: Ocorrencia; aoAlterar: () => void; aoSalvar: (texto: string) => void }) {
  const [valor, setValor] = useState<number | null>(ocorrencia.valor);
  const focoAutomatico = useFocoAutomatico();
  const [escopo, setEscopo] = useState<"mes" | "adiante">("mes");
  const [erro, setErro] = useState<string>();
  const [salvando, iniciar] = useTransition();
  const [removendo, iniciarRemocao] = useTransition();
  const [excluindo, iniciarExclusao] = useTransition();
  const [confirmarExclusao, setConfirmarExclusao] = useState(false);
  const mes = nomeDoMes(ocorrencia.mes).toLowerCase();

  return (
    <form
      onChange={aoAlterar}
      onSubmit={(e) => {
        e.preventDefault();
        if (!valor || valor <= 0) return setErro("Digite o valor.");
        iniciar(async () => {
          const r = await alterarOcorrencia({ recorrenteId: ocorrencia.recorrenteId, mes: ocorrencia.mes, valor, escopo });
          if (!r.ok) return setErro(r.campos?.valor ?? r.erro);
          aoSalvar(escopo === "mes" ? `Valor de ${mes} atualizado.` : `Valor atualizado de ${mes} em diante.`);
        });
      }}
      className="space-y-5"
      noValidate
    >
      <div>
        <p className="text-lg font-semibold">{ocorrencia.descricao}</p>
        <p className="text-grafite">
          Conta fixa em {mesLongo(ocorrencia.mes)}
          {ocorrencia.realizado ? (ocorrencia.natureza === "receita" ? ", já recebida" : ", já paga") : ""}.
        </p>
      </div>
      <CampoDinheiro grande id="ocorrencia-valor" rotulo="Valor (R$)" valor={valor} aoMudar={setValor} erro={erro} autoFocus={focoAutomatico} />
      <fieldset>
        <legend className="mb-1 text-sm font-medium">Essa mudança vale para</legend>
        {(
          [
            ["mes", `Só ${mes}`],
            ["adiante", `De ${mes} em diante`],
          ] as const
        ).map(([v, rotulo]) => (
          <label key={v} className="flex min-h-11 cursor-pointer items-center gap-2">
            <input type="radio" name="escopo" checked={escopo === v} onChange={() => setEscopo(v)} className="size-4 accent-tinta" />
            {rotulo}
          </label>
        ))}
        <p className="text-sm text-cinza">Meses já pagos nunca mudam.</p>
      </fieldset>
      <Botao type="submit" carregando={salvando} className="w-full">
        Salvar
      </Botao>
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-linha pt-5">
        <BotaoAcao
          icone={CalendarX2}
          carregando={removendo}
          onClick={() =>
            iniciarRemocao(async () => {
              const r = await removerOcorrencia({ recorrenteId: ocorrencia.recorrenteId, mes: ocorrencia.mes });
              if (!r.ok) return setErro(r.erro);
              aoSalvar(`${ocorrencia.descricao} excluída de ${mes}.`);
            })
          }
        >
          Excluir só de {mes}
        </BotaoAcao>
        <BotaoAcao perigo icone={Trash2} onClick={() => setConfirmarExclusao(true)}>
          {ocorrencia.noDebito ? "Parar de repetir" : "Excluir conta fixa"}
        </BotaoAcao>
      </div>
      {confirmarExclusao ? (
        <div role="alertdialog" aria-label={`Excluir ${ocorrencia.descricao}`} className="border-2 border-negativo p-4">
          <p className="font-medium">
            {ocorrencia.noDebito ? `Parar de repetir ${ocorrencia.descricao} a partir de ${mes}?` : `Excluir ${ocorrencia.descricao} de ${mes} em diante?`}
          </p>
          <p className="text-sm text-grafite">Os meses anteriores continuam como estão.</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <Botao
              type="button"
              variante="perigo"
              carregando={excluindo}
              onClick={() =>
                iniciarExclusao(async () => {
                  const r = await excluirDaquiEmDiante({ recorrenteId: ocorrencia.recorrenteId, mes: ocorrencia.mes });
                  if (!r.ok) return setErro(r.erro);
                  aoSalvar(ocorrencia.noDebito ? `${ocorrencia.descricao} não se repete mais a partir de ${mes}.` : `${ocorrencia.descricao} excluída de ${mes} em diante.`);
                })
              }
            >
              Excluir
            </Botao>
            <Botao type="button" variante="secundario" onClick={() => setConfirmarExclusao(false)}>
              Cancelar
            </Botao>
          </div>
        </div>
      ) : null}
    </form>
  );
}
