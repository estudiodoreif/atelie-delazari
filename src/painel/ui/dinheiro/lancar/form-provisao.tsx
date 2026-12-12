"use client";

import { useState, useTransition } from "react";
import { CalendarX2, Trash2 } from "@/painel/ui/dinheiro/simbolos";
import { Botao, BotaoAcao, Campo, CampoDinheiro } from "@/painel/ui/dinheiro/ui";
import { alternarEncerramentoProvisao, excluirProvisao, salvarProvisao } from "@/painel/dinheiro/dados/acoes-provisoes";
import { formatarReais, nomeDoMes } from "@/painel/dinheiro/lib/formato";
import type { EdicaoProvisao } from "./contexto";

/** Editar uma provisão (M8): nome e valor estimado, encerrar no mês (RM48) ou excluir. */
export function FormProvisao({ provisao, aoAlterar, aoSalvar }: { provisao: EdicaoProvisao; aoAlterar: () => void; aoSalvar: (texto: string) => void }) {
  const [nome, setNome] = useState(provisao.nome);
  const [estimado, setEstimado] = useState<number | null>(provisao.estimado);
  const [escopo, setEscopo] = useState<"mes" | "todas">("mes");
  const [erros, setErros] = useState<Record<string, string>>({});
  const [pendente, iniciar] = useTransition();
  const mes = nomeDoMes(provisao.mes).toLowerCase();
  const resta = Math.max(0, provisao.estimado - provisao.abatido);

  function executar(acao: () => Promise<{ ok: boolean; erro?: string }>, texto: string) {
    iniciar(async () => {
      const r = await acao();
      if (!r.ok) return setErros({ geral: r.erro ?? "Não foi possível salvar." });
      aoSalvar(texto);
    });
  }

  return (
    <form
      onChange={aoAlterar}
      onSubmit={(e) => {
        e.preventDefault();
        if (!nome.trim()) return setErros({ nome: "Preencha a descrição." });
        if (!estimado) return setErros({ estimado: "Digite o valor estimado." });
        executar(
          () =>
            salvarProvisao({ id: provisao.provisaoId, nome, estimado, mes: provisao.mes, forma: provisao.forma, escopo: provisao.repete ? escopo : "todas" }),
          "Reserva atualizada.",
        );
      }}
      className="space-y-5"
      noValidate
    >
      <dl className="grid grid-cols-3 gap-px overflow-hidden rounded-controle border border-linha bg-linha text-sm">
        {[
          ["Estimado", provisao.estimado],
          ["Já gasto", provisao.abatido],
          [provisao.encerrada ? "Sobrou" : "Resta", resta],
        ].map(([rotulo, valor]) => (
          <div key={rotulo as string} className="bg-papel p-3">
            <dt className="text-grafite">{rotulo}</dt>
            <dd className="numero font-semibold">{formatarReais(valor as number)}</dd>
          </div>
        ))}
      </dl>
      {provisao.encerrada ? <p className="text-sm text-grafite">Encerrada em {mes}: a sobra não conta mais no saldo.</p> : null}

      <Campo id="provisao-nome" rotulo="Descrição" value={nome} onChange={(e) => setNome(e.target.value)} erro={erros.nome} />
      <CampoDinheiro grande id="provisao-estimado" rotulo="Valor estimado (R$)" valor={estimado} aoMudar={setEstimado} erro={erros.estimado} />
      {provisao.repete ? (
        <fieldset>
          <legend className="mb-1 text-sm font-medium">O novo valor vale para</legend>
          {(
            [
              ["mes", `Só ${mes}`],
              ["todas", "Todos os meses"],
            ] as const
          ).map(([v, rotulo]) => (
            <label key={v} className="flex min-h-11 cursor-pointer items-center gap-2">
              <input type="radio" name="provisao-escopo" checked={escopo === v} onChange={() => setEscopo(v)} className="size-4 accent-tinta" />
              {rotulo}
            </label>
          ))}
        </fieldset>
      ) : null}
      {erros.geral ? (
        <p role="alert" className="rounded-2xl bg-nevoa px-4 py-3 text-sm font-medium">
          {erros.geral}
        </p>
      ) : null}
      <Botao type="submit" carregando={pendente} className="w-full">
        Salvar
      </Botao>

      <div className="space-y-3 border-t border-linha pt-5">
        <Botao
          type="button"
          variante="secundario"
          className="w-full"
          onClick={() =>
            executar(
              () => alternarEncerramentoProvisao({ id: provisao.provisaoId, mes: provisao.mes }),
              provisao.encerrada ? "Reserva reaberta." : `Reserva encerrada em ${mes}.`,
            )
          }
        >
          {provisao.encerrada ? "Reabrir neste mês" : `Encerrar em ${mes} (a sobra deixa de contar)`}
        </Botao>
        <div className="flex flex-wrap gap-2">
          <BotaoAcao
            perigo={!provisao.repete}
            icone={provisao.repete ? CalendarX2 : Trash2}
            onClick={() =>
              executar(() => excluirProvisao({ id: provisao.provisaoId, mes: provisao.mes, escopo: "mes" }), provisao.repete ? `Reserva excluída de ${mes}.` : "Reserva excluída.")
            }
          >
            {provisao.repete ? `Excluir só de ${mes}` : "Excluir reserva"}
          </BotaoAcao>
          {provisao.repete ? (
            <BotaoAcao
              perigo
              icone={Trash2}
              onClick={() => executar(() => excluirProvisao({ id: provisao.provisaoId, mes: provisao.mes, escopo: "todas" }), "Reserva excluída de todos os meses.")}
            >
              Excluir de todos os meses
            </BotaoAcao>
          ) : null}
        </div>
      </div>
    </form>
  );
}
