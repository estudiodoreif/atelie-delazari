"use client";

import { useState, useTransition } from "react";
import { Botao, Campo, CampoDinheiro, Selecao } from "@/painel/ui/dinheiro/ui";
import { salvarReceita } from "@/painel/dinheiro/dados/acoes";
import { mesLongo } from "@/painel/dinheiro/lib/formato";
import { compararMeses, type Mes } from "@/painel/dinheiro/motor";
import type { Ambiente, PedidoPainel } from "./contexto";
import { opcoesDeMes } from "./meses";
import { useFocoAutomatico } from "./foco";

type Tipo = "salario" | "pj" | "outras" | "resgate";

const ROTULOS: Record<Tipo, string> = {
  salario: "Salário",
  pj: "Do ateliê",
  outras: "Outra entrada (Pix recebido etc.)",
  resgate: "Resgate de investimento",
};

/** M7: salário, freelances, outras entradas e resgates. */
export function FormReceita({
  ambiente,
  pedido,
  aoAlterar,
  aoSalvar,
  prefixo = "",
}: {
  ambiente: Ambiente;
  pedido: PedidoPainel;
  aoAlterar: () => void;
  aoSalvar: (texto: string) => void;
  /** Para ids únicos quando o formulário aparece fora do painel (o Lançar do Início). */
  prefixo?: string;
}) {
  const focoAutomatico = useFocoAutomatico();
  const edicao = pedido.edicao?.origem === "receita" || pedido.edicao?.origem === "recebimentoPJ" ? pedido.edicao : undefined;
  const [tipo, setTipo] = useState<Tipo>(edicao?.tipo ?? pedido.tipoReceita ?? "salario");
  const rascunho = edicao ? undefined : pedido.rascunho;
  const [descricao, setDescricao] = useState(edicao?.descricao ?? rascunho?.descricao ?? "");
  const [valor, setValor] = useState<number | null>(edicao ? edicao.valor : (rascunho?.valor ?? null));
  const [mes, setMes] = useState<Mes>(edicao?.mes ?? pedido.mes ?? rascunho?.mes ?? ambiente.mesAtual);
  const [situacao, setSituacao] = useState(edicao?.situacao ?? sugerida(mes, ambiente.mesAtual));
  const [situacaoTocada, setSituacaoTocada] = useState(Boolean(edicao));
  const [erros, setErros] = useState<Record<string, string>>({});
  const [erroGeral, setErroGeral] = useState<string>();
  const [salvando, iniciar] = useTransition();

  function salvar(e: React.FormEvent) {
    e.preventDefault();
    const centavos = valor;
    const novos: Record<string, string> = {};
    if (!centavos || centavos <= 0) novos.valor = "Digite o valor.";
    if (tipo === "pj" && !descricao.trim()) novos.descricao = "Informe o cliente ou a descrição.";
    setErros(novos);
    setErroGeral(undefined);
    if (Object.keys(novos).length) {
      document.getElementById(`${prefixo}receita-${Object.keys(novos)[0]}`)?.focus();
      return;
    }
    iniciar(async () => {
      const r = await salvarReceita({ id: edicao?.id, tipo, descricao: descricao || undefined, valor: centavos!, mes, situacao });
      if (!r.ok) {
        setErros(r.campos ?? {});
        setErroGeral(r.erro);
        return;
      }
      aoSalvar(edicao ? "Receita atualizada." : "Receita salva.");
    });
  }

  return (
    <form onSubmit={salvar} onChange={aoAlterar} className="space-y-5" noValidate>
      <Selecao
        id={`${prefixo}receita-tipo`}
        rotulo="Tipo"
        value={tipo}
        onChange={(e) => setTipo(e.target.value as Tipo)}
        // Trocar entre PJ e os outros tipos mudaria a tabela; na edição, o tipo fica fixo.
        disabled={Boolean(edicao)}
      >
        {(Object.keys(ROTULOS) as Tipo[]).map((t) => (
          <option key={t} value={t}>
            {ROTULOS[t]}
          </option>
        ))}
      </Selecao>
      <Campo
        id={`${prefixo}receita-descricao`}
        rotulo={tipo === "pj" ? "Cliente ou descrição" : "Descrição (opcional)"}
        value={descricao}
        onChange={(e) => setDescricao(e.target.value)}
        autoComplete="off"
        list={tipo === "pj" && ambiente.clientesPJ.length ? `${prefixo}clientes-pj` : undefined}
        erro={erros.descricao}
      />
      {/* T26: sugere os clientes já usados. */}
      {tipo === "pj" && ambiente.clientesPJ.length ? (
        <datalist id={`${prefixo}clientes-pj`}>
          {ambiente.clientesPJ.map((c) => (
            <option key={c} value={c} />
          ))}
        </datalist>
      ) : null}
      <CampoDinheiro grande id={`${prefixo}receita-valor`} rotulo="Valor (R$)" valor={valor} aoMudar={setValor} autoFocus={focoAutomatico && !edicao && !prefixo} erro={erros.valor} />
      <Selecao
        id={`${prefixo}receita-mes`}
        rotulo={tipo === "pj" ? "Mês em que vai receber" : "Mês"}
        value={mes}
        onChange={(e) => {
          setMes(e.target.value);
          if (!situacaoTocada) setSituacao(sugerida(e.target.value, ambiente.mesAtual));
        }}
        erro={erros.mes}
      >
        {opcoesDeMes(ambiente, mes).map((m) => (
          <option key={m} value={m}>
            {mesLongo(m)}
          </option>
        ))}
      </Selecao>
      <fieldset>
        <legend className="mb-1 text-sm font-medium">Situação</legend>
        <div className="flex gap-5">
          {(["prevista", "recebida"] as const).map((s) => (
            <label key={s} className="flex min-h-11 cursor-pointer items-center gap-2">
              <input
                type="radio"
                name={`${prefixo}receita-situacao`}
                checked={situacao === s}
                onChange={() => {
                  setSituacao(s);
                  setSituacaoTocada(true);
                }}
                className="size-4 accent-tinta"
              />
              {s === "prevista" ? "Prevista" : "Recebida"}
            </label>
          ))}
        </div>
      </fieldset>
      {erroGeral ? (
        <p role="alert" className="rounded-2xl bg-nevoa px-4 py-3 text-sm font-medium">
          {erroGeral}
        </p>
      ) : null}
      <Botao type="submit" carregando={salvando} className="w-full">
        {edicao ? "Salvar alterações" : "Salvar receita"}
      </Botao>
    </form>
  );
}

function sugerida(mes: Mes, mesAtual: Mes): "prevista" | "recebida" {
  return compararMeses(mes, mesAtual) <= 0 ? "recebida" : "prevista";
}
