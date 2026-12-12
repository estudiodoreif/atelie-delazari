"use client";

import { useState, useTransition, type FormEvent, type ReactNode } from "react";
import {
  arquivarInvestimento,
  excluirInvestimento,
  ligarAoInvestimento,
  registrarMovimento,
  salvarInvestimento,
} from "@/painel/dinheiro/dados/acoes-investimentos";
import type { ItemDaCarteira, LancamentoSolto } from "@/painel/dinheiro/dados/investimentos";
import type { Resultado } from "@/painel/dinheiro/dados/acoes";
import { formatarReais } from "@/painel/dinheiro/lib/formato";
import { Botao, Campo, CampoDinheiro, Segmentado, Selecao } from "../ui";
import { formatarCotacao, formatarPercentualCdi, lerPercentual } from "./formato";

type Erros = Record<string, string>;

function useEnvio(aoConcluir: () => void) {
  const [enviando, iniciar] = useTransition();
  const [erro, setErro] = useState<string | null>(null);
  const [campos, setCampos] = useState<Erros>({});
  const enviar = (acao: () => Promise<Resultado<unknown>>) =>
    iniciar(async () => {
      const r = await acao();
      if (r.ok) {
        setErro(null);
        setCampos({});
        aoConcluir();
      } else {
        setErro(r.erro);
        setCampos(r.campos ?? {});
      }
    });
  return { enviando, erro, campos, enviar };
}

function Erro({ texto }: { texto: string | null }) {
  return texto ? (
    <p role="alert" className="rounded-[1rem] bg-negativo-fundo px-4 py-3 text-sm font-medium text-negativo">
      {texto}
    </p>
  ) : null;
}

function Formulario({ aoEnviar, children }: { aoEnviar: () => void; children: ReactNode }) {
  return (
    <form
      noValidate
      className="space-y-5"
      onSubmit={(e: FormEvent) => {
        e.preventDefault();
        aoEnviar();
      }}
    >
      {children}
    </form>
  );
}

// ---------- Novo investimento e edição ----------

export function FormInvestimento({ item, tipoInicial, aoConcluir }: { item?: ItemDaCarteira; tipoInicial?: "cdi" | "dolar"; aoConcluir: () => void }) {
  const [tipo, setTipo] = useState<"cdi" | "dolar">(item?.tipo ?? tipoInicial ?? "cdi");
  const [nome, setNome] = useState(item?.nome ?? "");
  const [percentual, setPercentual] = useState(item?.percentualCdi ? formatarPercentualCdi(item.percentualCdi).replace("%", "") : "100");
  const [vencimento, setVencimento] = useState(item?.vencimento ?? "");
  const [instituicao, setInstituicao] = useState(item?.instituicao ?? "");
  const [confirmarExclusao, setConfirmarExclusao] = useState(false);
  const { enviando, erro, campos, enviar } = useEnvio(aoConcluir);

  return (
    <Formulario
      aoEnviar={() =>
        enviar(() =>
          salvarInvestimento({
            id: item?.id,
            tipo,
            nome,
            percentualCdi: tipo === "cdi" ? (lerPercentual(percentual) ?? 0) : null,
            vencimento: tipo === "cdi" && vencimento ? vencimento : null,
            instituicao: instituicao || null,
          }),
        )
      }
    >
      {item ? null : (
        <Segmentado
          nome="tipo-investimento"
          legenda="O que é"
          valor={tipo}
          aoMudar={setTipo}
          opcoes={[
            { valor: "cdi", rotulo: "CDB ou renda fixa no CDI" },
            { valor: "dolar", rotulo: "Dólar" },
          ]}
        />
      )}
      <Campo
        id="inv-nome"
        rotulo="Nome"
        placeholder={tipo === "cdi" ? "CDB C6" : "Dólares"}
        value={nome}
        onChange={(e) => setNome(e.target.value)}
        erro={campos.nome}
        autoFocus
      />
      {tipo === "cdi" ? (
        <>
          <Campo
            id="inv-percentual"
            rotulo="Rende quanto do CDI (%)"
            inputMode="decimal"
            numerico
            value={percentual}
            onChange={(e) => setPercentual(e.target.value)}
            erro={campos.percentualCdi}
            dica="Está no contrato do CDB: 100%, 102%, 110%…"
          />
          <Campo
            id="inv-vencimento"
            rotulo="Vencimento (opcional)"
            type="date"
            value={vencimento}
            onChange={(e) => setVencimento(e.target.value)}
            erro={campos.vencimento}
          />
        </>
      ) : null}
      <Campo
        id="inv-instituicao"
        rotulo="Onde está (opcional)"
        placeholder={tipo === "cdi" ? "C6" : "C6 Global, Wise…"}
        value={instituicao}
        onChange={(e) => setInstituicao(e.target.value)}
        erro={campos.instituicao}
      />
      <Erro texto={erro} />
      <Botao type="submit" carregando={enviando} className="w-full">
        {item ? "Salvar" : "Criar investimento"}
      </Botao>

      {item ? (
        <div className="space-y-3 border-t border-linha pt-5">
          <Botao
            type="button"
            variante="secundario"
            className="w-full"
            disabled={enviando}
            onClick={() => enviar(() => arquivarInvestimento({ id: item.id, arquivado: !item.arquivado }))}
          >
            {item.arquivado ? "Voltar para a lista" : "Arquivar (já resgatei tudo)"}
          </Botao>
          {confirmarExclusao ? (
            <div role="alertdialog" aria-labelledby="inv-excluir" className="space-y-3 rounded-[1.25rem] bg-negativo-fundo p-4">
              <p id="inv-excluir" className="text-sm font-medium">
                Apagar {item.nome} e todos os movimentos dele? O que passou pela conta continua na conta.
              </p>
              <div className="flex gap-2">
                <Botao type="button" variante="perigo" carregando={enviando} onClick={() => enviar(() => excluirInvestimento({ id: item.id }))}>
                  Apagar
                </Botao>
                <Botao type="button" variante="secundario" onClick={() => setConfirmarExclusao(false)}>
                  Cancelar
                </Botao>
              </div>
            </div>
          ) : (
            <Botao type="button" variante="secundario" className="w-full text-negativo" onClick={() => setConfirmarExclusao(true)}>
              Apagar investimento
            </Botao>
          )}
        </div>
      ) : null}
    </Formulario>
  );
}

// ---------- Movimentos ----------

export type TipoDoFormulario = "aplicacao" | "resgate" | "acerto";

export function tituloDoMovimento(tipo: TipoDoFormulario, item: ItemDaCarteira) {
  const dolar = item.tipo === "dolar";
  if (tipo === "aplicacao") return dolar ? "Comprar dólares" : "Aplicar";
  if (tipo === "resgate") return dolar ? "Vender dólares" : "Resgatar";
  return dolar ? "Acertar quantidade" : "Acertar com o banco";
}

export function FormMovimento({
  item,
  tipo,
  hoje,
  mesInicio,
  aoConcluir,
}: {
  item: ItemDaCarteira;
  tipo: TipoDoFormulario;
  hoje: string;
  /** Início do uso da conta: antes dele, o movimento não passa pela conta. */
  mesInicio: string;
  aoConcluir: () => void;
}) {
  const dolar = item.tipo === "dolar";
  const [valor, setValor] = useState<number | null>(tipo === "acerto" && !dolar ? item.bruto : null);
  const [quantidade, setQuantidade] = useState<number | null>(tipo === "acerto" && dolar ? item.quantidade : null);
  const [data, setData] = useState(hoje);
  const [naConta, setNaConta] = useState(true);
  const { enviando, erro, campos, enviar } = useEnvio(aoConcluir);
  const antesDaConta = data.slice(0, 7) < mesInicio;
  const ligaNaConta = tipo !== "acerto";
  const porDolar = dolar && valor && quantidade ? valor / quantidade : null;

  return (
    <Formulario
      aoEnviar={() =>
        enviar(() =>
          registrarMovimento({
            investimentoId: item.id,
            tipo,
            data,
            valor: valor ?? 0,
            quantidade: dolar ? quantidade : null,
            naConta: ligaNaConta && naConta && !antesDaConta,
          }),
        )
      }
    >
      {tipo === "acerto" ? (
        <p className="text-sm text-cinza">
          {dolar
            ? "Informe quantos dólares a conta mostra hoje. Corrige taxas e arredondamentos sem mudar o que você pagou."
            : "O cálculo pelo CDI é uma estimativa. Informe o valor bruto que o banco mostra hoje e o app passa a partir dele."}
        </p>
      ) : null}

      {dolar ? (
        <CampoDinheiro
          id="mov-quantidade"
          rotulo={tipo === "aplicacao" ? "Dólares comprados (US$)" : tipo === "resgate" ? "Dólares vendidos (US$)" : "Dólares que você tem (US$)"}
          valor={quantidade}
          aoMudar={setQuantidade}
          erro={campos.quantidade}
          autoFocus
        />
      ) : null}
      {dolar && tipo === "acerto" ? null : (
        <CampoDinheiro
          id="mov-valor"
          rotulo={
            dolar
              ? tipo === "aplicacao"
                ? "Reais pagos, com IOF e taxas (R$)"
                : "Reais recebidos (R$)"
              : tipo === "aplicacao"
                ? "Valor aplicado (R$)"
                : tipo === "resgate"
                  ? "Valor resgatado (R$)"
                  : "Saldo bruto no banco (R$)"
          }
          valor={valor}
          aoMudar={setValor}
          erro={campos.valor}
          autoFocus={!dolar}
          dica={
            porDolar
              ? `Saiu a ${formatarCotacao(porDolar)} por dólar.`
              : !dolar && tipo === "resgate"
                ? `Hoje o bruto estimado é ${formatarReais(item.bruto)}.`
                : !dolar && tipo === "acerto"
                  ? `O app estima ${formatarReais(item.bruto)}.`
                  : undefined
          }
        />
      )}
      <Campo id="mov-data" rotulo="Data" type="date" max={tipo === "aplicacao" ? undefined : hoje} value={data} onChange={(e) => setData(e.target.value)} erro={campos.data} />

      {ligaNaConta ? (
        <div>
          <label className={`flex items-start gap-3 rounded-[1.25rem] bg-nevoa p-4 ${antesDaConta ? "opacity-60" : "cursor-pointer"}`}>
            <input
              type="checkbox"
              className="mt-0.5 size-5 shrink-0 accent-[var(--floresta)]"
              checked={naConta && !antesDaConta}
              disabled={antesDaConta}
              onChange={(e) => setNaConta(e.target.checked)}
            />
            <span className="text-sm">
              <span className="block font-medium">{tipo === "aplicacao" ? "Saiu da conta corrente" : "Voltou para a conta corrente"}</span>
              <span className="block text-cinza">
                {antesDaConta
                  ? "Essa data é antes do início do seu uso da conta: fica só aqui."
                  : tipo === "aplicacao"
                    ? "Lança o valor no mês, na categoria Investimento, que não conta como gasto."
                    : "Lança o valor como receita (resgate de investimento) no mês."}
              </span>
            </span>
          </label>
          {campos.naConta ? <p className="mt-1 text-sm font-medium text-negativo">{campos.naConta}</p> : null}
        </div>
      ) : null}

      <Erro texto={erro} />
      <Botao type="submit" carregando={enviando} className="w-full">
        {tipo === "acerto" ? "Acertar" : "Registrar"}
      </Botao>
    </Formulario>
  );
}

// ---------- Ligar um lançamento que já estava na conta ----------

export function FormLigar({ solto, itens, aoConcluir }: { solto: LancamentoSolto; itens: ItemDaCarteira[]; aoConcluir: () => void }) {
  const [investimentoId, setInvestimentoId] = useState(itens[0]?.id ?? "");
  const [data, setData] = useState(solto.data);
  const [quantidade, setQuantidade] = useState<number | null>(null);
  const { enviando, erro, campos, enviar } = useEnvio(aoConcluir);
  const escolhido = itens.find((i) => i.id === investimentoId);

  return (
    <Formulario
      aoEnviar={() =>
        enviar(() => ligarAoInvestimento({ origem: solto.origem, id: solto.id, investimentoId, data, quantidade: escolhido?.tipo === "dolar" ? quantidade : null }))
      }
    >
      <div className="rounded-[1.25rem] bg-nevoa p-4 text-sm">
        <span className="block font-medium">{solto.descricao}</span>
        <span className="numero block text-cinza">
          {solto.origem === "lancamento" ? "Saiu" : "Voltou"} {formatarReais(solto.valor)}
        </span>
      </div>
      <Selecao id="ligar-investimento" rotulo="Investimento" value={investimentoId} onChange={(e) => setInvestimentoId(e.target.value)} erro={campos.investimentoId}>
        {itens.map((i) => (
          <option key={i.id} value={i.id}>
            {i.nome}
          </option>
        ))}
      </Selecao>
      {escolhido?.tipo === "dolar" ? (
        <CampoDinheiro
          id="ligar-quantidade"
          rotulo={solto.origem === "lancamento" ? "Dólares comprados (US$)" : "Dólares vendidos (US$)"}
          valor={quantidade}
          aoMudar={setQuantidade}
          erro={campos.quantidade}
          dica={quantidade ? `Saiu a ${formatarCotacao(solto.valor / quantidade)} por dólar.` : undefined}
        />
      ) : null}
      <Campo id="ligar-data" rotulo="Data" type="date" value={data} onChange={(e) => setData(e.target.value)} erro={campos.data} dica="A do dia em que o dinheiro foi aplicado ou resgatado." />
      <Erro texto={erro} />
      <Botao type="submit" carregando={enviando} className="w-full">
        Levar para o investimento
      </Botao>
    </Formulario>
  );
}

