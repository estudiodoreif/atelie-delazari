"use client";

import { useState, useTransition } from "react";
import { useAvisar } from "@/painel/ui/dinheiro/avisos";
import { Botao, Campo, CampoDinheiro } from "@/painel/ui/dinheiro/ui";
import { atualizarConta } from "@/painel/dinheiro/dados/acoes";
import { formatarReais, mesLongo } from "@/painel/dinheiro/lib/formato";

type Conta = { nome: string; saldoInicial: number; mesInicio: string; dataInicio: string };

/**
 * T43 e P13: a conta corrente, para ler e editar. O nome muda livre. O saldo inicial muda todos os saldos: antes de
 * salvar, a confirmação mostra o valor antigo e o novo; depois, o aviso tem Desfazer. O mês de início fica só para
 * leitura (mudar o começo mexe em todos os meses lançados).
 */
export function EditarConta({ conta }: { conta: Conta }) {
  const avisar = useAvisar();
  const [editando, setEditando] = useState(false);
  const [nome, setNome] = useState(conta.nome);
  const [saldo, setSaldo] = useState<number | null>(conta.saldoInicial);
  const [confirmar, setConfirmar] = useState(false);
  const [erros, setErros] = useState<Record<string, string>>({});
  const [salvando, iniciar] = useTransition();

  function salvar() {
    const antes = { nome: conta.nome, saldoInicial: conta.saldoInicial };
    iniciar(async () => {
      const r = await atualizarConta({ nome, saldoInicial: saldo ?? 0 });
      if (!r.ok) {
        setConfirmar(false);
        return setErros(r.campos ?? { geral: r.erro });
      }
      setErros({});
      setConfirmar(false);
      setEditando(false);
      avisar({
        texto: saldo !== conta.saldoInicial ? "Saldo inicial alterado. Os saldos já foram recalculados." : "Nome da conta alterado.",
        acao: { rotulo: "Desfazer", executar: async () => void (await atualizarConta(antes)) },
      });
    });
  }

  if (!editando) {
    return (
      <>
        {/* Uma linha por dado, com o valor à direita; a explicação do saldo inicial ocupa a largura toda embaixo. */}
        <dl className="divide-y divide-linha text-[0.9375rem]">
          <div className="flex justify-between gap-3 py-2.5 first:pt-0">
            <dt className="text-cinza">Nome</dt>
            <dd className="min-w-0 truncate font-medium">{conta.nome}</dd>
          </div>
          <div className="grid grid-cols-[1fr_auto] gap-x-3 py-2.5">
            <dt className="text-cinza">Saldo inicial</dt>
            <dd className="numero font-medium">{formatarReais(conta.saldoInicial)}</dd>
            <dd className="col-span-2 mt-1 text-sm text-cinza">
              O que havia na conta quando você começou a usar o Dinheiro, em {conta.dataInicio}. É o ponto de partida dos cálculos e não muda com os gastos.
            </dd>
          </div>
          <div className="flex justify-between gap-3 py-2.5">
            <dt className="text-cinza">Início</dt>
            <dd className="font-medium">{mesLongo(conta.mesInicio)}</dd>
          </div>
        </dl>
        <Botao variante="secundario" className="mt-4" onClick={() => setEditando(true)}>
          Editar
        </Botao>
      </>
    );
  }

  const mudouSaldo = saldo !== conta.saldoInicial;
  return (
    <form
      noValidate
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        if (saldo === null) return setErros({ saldoInicial: "Digite o saldo inicial." });
        // O saldo inicial muda todos os saldos (P13): confirma antes, com o valor antigo e o novo.
        if (mudouSaldo) setConfirmar(true);
        else salvar();
      }}
    >
      <Campo id="conta-nome" rotulo="Nome" value={nome} onChange={(e) => setNome(e.target.value)} maxLength={40} placeholder="Ex.: C6" erro={erros.nome} />
      <CampoDinheiro id="conta-saldo" rotulo="Saldo inicial (R$)" valor={saldo} aoMudar={setSaldo} erro={erros.saldoInicial} />
      <div>
        <p className="text-sm font-medium">Início</p>
        <p className="mt-1">{mesLongo(conta.mesInicio)}</p>
        <p className="mt-1 text-sm text-grafite">O mês de início não muda por aqui: mudar o começo mexe em todos os meses já lançados.</p>
      </div>
      {erros.geral ? (
        <p role="alert" className="text-sm font-medium text-negativo">
          {erros.geral}
        </p>
      ) : null}

      {confirmar ? (
        <div role="alertdialog" aria-labelledby="conta-confirmar" className="rounded-cartao bg-atrasado-fundo p-4">
          <p id="conta-confirmar" className="font-semibold text-atrasado">
            Todos os saldos vão mudar.
          </p>
          <p className="mt-1 text-sm text-grafite">
            Saldo inicial: de <span className="numero font-semibold text-tinta">{formatarReais(conta.saldoInicial)}</span> para{" "}
            <span className="numero font-semibold text-tinta">{formatarReais(saldo ?? 0)}</span>. Todos os meses passam a partir do novo valor.
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            <Botao type="button" carregando={salvando} onClick={salvar}>
              Mudar o saldo inicial
            </Botao>
            <Botao type="button" variante="secundario" onClick={() => setConfirmar(false)}>
              Voltar
            </Botao>
          </div>
        </div>
      ) : (
        <div className="flex flex-wrap gap-2">
          <Botao type="submit" carregando={salvando} disabled={!mudouSaldo && nome.trim() === conta.nome}>
            Salvar
          </Botao>
          <Botao
            type="button"
            variante="secundario"
            onClick={() => {
              setEditando(false);
              setNome(conta.nome);
              setSaldo(conta.saldoInicial);
              setErros({});
            }}
          >
            Cancelar
          </Botao>
        </div>
      )}
    </form>
  );
}
