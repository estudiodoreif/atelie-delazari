"use client";

import { useState, useTransition } from "react";
import { Botao, Campo, CampoDinheiro, Segmentado, Selecao } from "@/painel/ui/dinheiro/ui";
import { criarCartao } from "@/painel/dinheiro/dados/acoes";
import { salvarRecorrente } from "@/painel/dinheiro/dados/acoes-recorrentes";
import { mesLongo } from "@/painel/dinheiro/lib/formato";
import { compararMeses } from "@/painel/dinheiro/motor";
import { SeletorCategoria, sugerirCategoria } from "./categoria";
import type { Ambiente, PedidoPainel } from "./contexto";
import { opcoesDeMes } from "./meses";
import { useFocoAutomatico } from "./foco";

/**
 * Conta fixa, assinatura ou receita que se repete (M5). Cadastrada uma vez, aparece em todos os meses
 * do início ao fim. Na edição, a mudança vale a partir de um mês: os anteriores ficam como estavam (RM19, RM20).
 */
export function FormRecorrente({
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
  const molde = pedido.molde;
  const [natureza, setNatureza] = useState<"despesa" | "receita">(molde?.natureza ?? "despesa");
  const [descricao, setDescricao] = useState(molde?.descricao ?? "");
  const [valor, setValor] = useState<number | null>(molde?.valor ?? null);
  const [forma, setForma] = useState(molde?.forma ?? pedido.forma ?? "fixa");
  const [cartoes, setCartoes] = useState(ambiente.cartoes);
  const [nomeNovoCartao, setNomeNovoCartao] = useState("");
  const naConta = forma === "fixa" || forma === "debito";
  const NOVO = "__novo";
  const [tipoReceita, setTipoReceita] = useState(molde?.tipoReceita ?? "salario");
  const [mesInicio, setMesInicio] = useState(molde?.mesInicio ?? ambiente.mesAtual);
  const [semFim, setSemFim] = useState(!molde?.mesFim);
  const [mesFim, setMesFim] = useState(molde?.mesFim ?? ambiente.mesAtual);
  const [dia, setDia] = useState(molde?.diaVencimento ? String(molde.diaVencimento) : "");
  const primeiroMesEditavel = molde && compararMeses(ambiente.mesAtual, molde.mesInicio) > 0 ? ambiente.mesAtual : molde?.mesInicio;
  const [aPartirDe, setAPartirDe] = useState(primeiroMesEditavel ?? ambiente.mesAtual);
  const [categoriaEscolhida, setCategoriaEscolhida] = useState<string | null>(molde?.categoriaId ?? null);
  const categoriaId = categoriaEscolhida ?? sugerirCategoria(descricao, ambiente);
  const [erros, setErros] = useState<Record<string, string>>({});
  const [salvando, iniciar] = useTransition();

  const mudouValor = molde && (valor !== molde.valor || descricao !== molde.descricao || (natureza === "despesa" && forma !== molde.forma));

  function salvar(e: React.FormEvent) {
    e.preventDefault();
    const novos: Record<string, string> = {};
    if (!descricao.trim()) novos.descricao = "Preencha a descrição.";
    if (!valor || valor <= 0) novos.valor = "Digite o valor.";
    const diaNumero = dia ? Number(dia) : null;
    if (diaNumero !== null && !(diaNumero >= 1 && diaNumero <= 31)) novos.diaVencimento = "Use um dia de 1 a 31.";
    if (natureza === "despesa" && !naConta && forma !== NOVO && !cartoes.some((c) => c.id === forma)) novos.forma = "Escolha o cartão.";
    if (forma === NOVO && !nomeNovoCartao.trim()) novos.novoCartao = "Dê um nome ao cartão.";
    setErros(novos);
    if (Object.keys(novos).length) return;
    iniciar(async () => {
      let formaFinal = forma;
      if (natureza === "despesa" && forma === NOVO) {
        const c = await criarCartao({ nome: nomeNovoCartao });
        if (!c.ok) return setErros({ novoCartao: c.campos?.nome ?? c.erro });
        setCartoes((lista) => [...lista, c.dados]);
        setForma(c.dados.id);
        formaFinal = c.dados.id;
      }
      const r = await salvarRecorrente({
        id: molde?.id,
        natureza,
        descricao,
        valor: valor!,
        forma: natureza === "despesa" ? formaFinal : undefined,
        tipoReceita: natureza === "receita" ? tipoReceita : undefined,
        mesInicio,
        mesFim: semFim ? undefined : mesFim,
        diaVencimento: diaNumero,
        aPartirDe: molde ? aPartirDe : undefined,
        categoriaId: natureza === "despesa" ? categoriaId || null : null,
      });
      if (!r.ok) {
        setErros({ ...(r.campos ?? {}), geral: r.erro });
        return;
      }
      aoSalvar(molde ? "Conta fixa atualizada." : "Conta fixa salva. Ela já aparece em todos os meses.");
    });
  }

  return (
    <form onSubmit={salvar} onChange={aoAlterar} className="space-y-5" noValidate>
      {molde ? null : (
        <Segmentado
          nome="natureza-recorrente"
          legenda="É uma despesa ou uma receita?"
          valor={natureza}
          aoMudar={setNatureza}
          opcoes={[
            { valor: "despesa", rotulo: "Despesa" },
            { valor: "receita", rotulo: "Receita" },
          ]}
        />
      )}
      <Campo
        id={`${prefixo}recorrente-descricao`}
        rotulo="Descrição"
        value={descricao}
        onChange={(e) => setDescricao(e.target.value)}
        placeholder={natureza === "despesa" ? "Ex.: Luz, Internet, Spotify" : "Ex.: Salário"}
        autoComplete="off"
        autoFocus={focoAutomatico && !molde && !prefixo}
        erro={erros.descricao}
      />
      <CampoDinheiro grande id={`${prefixo}recorrente-valor`} rotulo="Valor por mês (R$)" valor={valor} aoMudar={setValor} erro={erros.valor} />

      {natureza === "despesa" ? (
        <SeletorCategoria id={`${prefixo}recorrente-categoria`} ambiente={ambiente} valor={categoriaId} aoMudar={setCategoriaEscolhida} erro={erros.categoria} />
      ) : null}
      {natureza === "despesa" ? (
        <div className="space-y-4">
          <Segmentado
            nome={`${prefixo}recorrente-onde`}
            legenda="Onde é pago"
            valor={naConta ? "conta" : "cartao"}
            aoMudar={(v) => setForma(v === "conta" ? "fixa" : (cartoes[0]?.id ?? NOVO))}
            opcoes={[
              { valor: "conta", rotulo: "Na conta corrente" },
              { valor: "cartao", rotulo: "No cartão de crédito" },
            ]}
          />
          {naConta ? (
            // Na conta corrente, a pessoa escolhe o bloco do mês: Fixas (conta que não acaba) ou Débito (repete por um tempo).
            <Segmentado
              nome={`${prefixo}recorrente-bloco`}
              legenda="Aparece no mês em"
              valor={forma === "debito" ? "debito" : "fixa"}
              aoMudar={(v) => setForma(v)}
              opcoes={[
                { valor: "fixa", rotulo: "Fixas" },
                { valor: "debito", rotulo: "Débito" },
              ]}
            />
          ) : null}
          {naConta ? (
            <p className="-mt-2 text-sm text-cinza">
              {forma === "debito"
                ? "Débito ou Pix que se repete por um tempo, como a parcela do carro. Entra no bloco Débito do mês."
                : "Boleto, débito automático ou Pix de uma conta da casa. Entra no bloco Fixas do mês."}
            </p>
          ) : (
            <>
              <Selecao id={`${prefixo}recorrente-forma`} rotulo="Cartão" value={forma} onChange={(e) => setForma(e.target.value)} erro={erros.forma}>
                {cartoes.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.nome}
                  </option>
                ))}
                <option value={NOVO}>Novo cartão…</option>
              </Selecao>
              {forma === NOVO ? (
                <Campo
                  id={`${prefixo}recorrente-novoCartao`}
                  rotulo="Nome do cartão"
                  value={nomeNovoCartao}
                  onChange={(e) => setNomeNovoCartao(e.target.value)}
                  placeholder="Ex.: C6, Nubank"
                  erro={erros.novoCartao}
                />
              ) : null}
              <p className="-mt-2 text-sm text-cinza">Assinatura: entra na fatura do cartão, no mês em que a fatura é paga.</p>
            </>
          )}
        </div>
      ) : (
        <Selecao
          id={`${prefixo}recorrente-tipo`}
          rotulo="Tipo"
          value={tipoReceita}
          onChange={(e) => setTipoReceita(e.target.value as typeof tipoReceita)}
        >
          <option value="salario">Salário</option>
          <option value="outras">Outra entrada</option>
          <option value="resgate">Resgate de investimento</option>
        </Selecao>
      )}

      {natureza === "despesa" && naConta ? (
        <Campo
          id={`${prefixo}recorrente-diaVencimento`}
          rotulo="Dia do vencimento (opcional)"
          value={dia}
          onChange={(e) => setDia(e.target.value.replace(/\D/g, "").slice(0, 2))}
          inputMode="numeric"
          className="max-w-40"
          erro={erros.diaVencimento}
        />
      ) : null}

      {molde && mudouValor ? (
        <Selecao
          id={`${prefixo}recorrente-aPartirDe`}
          rotulo="A mudança vale a partir de"
          value={aPartirDe}
          onChange={(e) => setAPartirDe(e.target.value)}
        >
          {opcoesDeMes(ambiente)
            .filter((m) => compararMeses(m, molde.mesInicio) >= 0)
            .map((m) => (
              <option key={m} value={m}>
                {mesLongo(m)}
              </option>
            ))}
        </Selecao>
      ) : null}
      {molde && mudouValor ? <p className="-mt-3 text-sm text-cinza">Os meses anteriores e os já pagos continuam como estavam.</p> : null}

      {molde ? null : (
        <Selecao
          id={`${prefixo}recorrente-mesInicio`}
          rotulo="Começa em"
          value={mesInicio}
          onChange={(e) => setMesInicio(e.target.value)}
          erro={erros.mesInicio}
        >
          {opcoesDeMes(ambiente).map((m) => (
            <option key={m} value={m}>
              {mesLongo(m)}
            </option>
          ))}
        </Selecao>
      )}

      <fieldset>
        <legend className="mb-1 text-sm font-medium">Até quando</legend>
        <label className="flex min-h-11 cursor-pointer items-center gap-2">
          <input type="checkbox" checked={semFim} onChange={(e) => setSemFim(e.target.checked)} className="size-4 accent-tinta" />
          Sem data para acabar
        </label>
        {semFim ? null : (
          <Selecao
            id={`${prefixo}recorrente-mesFim`}
            rotulo="Último mês"
            value={mesFim}
            onChange={(e) => setMesFim(e.target.value)}
            erro={erros.mesFim}
          >
            {opcoesDeMes(ambiente)
              .filter((m) => compararMeses(m, mesInicio) >= 0)
              .map((m) => (
                <option key={m} value={m}>
                  {mesLongo(m)}
                </option>
              ))}
          </Selecao>
        )}
      </fieldset>

      {erros.geral ? (
        <p role="alert" className="rounded-2xl bg-nevoa px-4 py-3 text-sm font-medium">
          {erros.geral}
        </p>
      ) : null}
      <Botao type="submit" carregando={salvando} className="w-full">
        {molde ? "Salvar alterações" : "Salvar conta fixa"}
      </Botao>
    </form>
  );
}
