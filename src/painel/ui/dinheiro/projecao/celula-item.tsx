"use client";

import { Check, Clock } from "@/painel/ui/dinheiro/simbolos";
import Link from "next/link";
import { usePainelLancar, type Edicao, type EdicaoProvisao } from "@/painel/ui/dinheiro/lancar/contexto";
import { formatarNumero } from "@/painel/dinheiro/lib/formato";
import { classeSelecionada, useCelulaSomavel } from "./soma";

export type Situacao = "paga" | "prevista" | "atrasada";

/** Ícone + cor da situação. Previsto fica neutro, como o preto da planilha; pago em verde; atrasado em âmbar. */
export function MarcaSituacao({ situacao }: { situacao: Situacao }) {
  if (situacao === "paga") return <Check aria-label="pago" className="size-3.5 shrink-0 text-pago" strokeWidth={2.5} />;
  if (situacao === "atrasada") return <Clock aria-label="atrasado" className="size-3.5 shrink-0 text-atrasado" strokeWidth={2.25} />;
  return <span aria-hidden className="size-3.5 shrink-0" />;
}

const corDoValor: Record<Situacao, string> = { paga: "text-pago", atrasada: "text-atrasado", prevista: "text-tinta" };

/** Célula de uma linha fixa: só o valor (o nome está na coluna da esquerda). */
export function CelulaValor({
  chave,
  valor,
  situacao,
  rotulo,
  edicao,
  href,
}: {
  /** Identifica a célula na soma das selecionadas. */
  chave: string;
  valor: number;
  situacao: Situacao;
  rotulo: string;
  edicao?: Edicao;
  href: string;
}) {
  const { abrir } = usePainelLancar();
  const soma = useCelulaSomavel(chave, valor);
  const classe = `flex w-full min-h-8 items-center justify-end gap-1.5 rounded-[3px] px-2 ${soma.selecionada ? classeSelecionada : ""}`;
  const conteudo = (
    <>
      <MarcaSituacao situacao={situacao} />
      <span className={`numero ${corDoValor[situacao]}`}>{formatarNumero(valor)}</span>
    </>
  );
  const aria = `${rotulo}: ${formatarNumero(valor)}, ${situacao === "paga" ? "pago" : situacao === "atrasada" ? "atrasado" : "previsto"}`;
  if (edicao) {
    return (
      <button
        type="button"
        onClick={(e) => soma.aoClicar(e) || abrir({ edicao })}
        aria-pressed={soma.modo ? soma.selecionada : undefined}
        className={`${classe} hover:outline hover:outline-1 hover:outline-tinta ${soma.selecionada ? "" : "hover:bg-papel"}`}
        aria-label={soma.modo ? aria : `Editar ${aria}`}
      >
        {conteudo}
      </button>
    );
  }
  return (
    <Link href={href} onClick={soma.aoClicar} className={`${classe} hover:underline`} aria-label={aria}>
      {conteudo}
    </Link>
  );
}

/** Célula de uma compra avulsa: descrição e valor, como as listas de Débito e Cartão da planilha. */
export function CelulaCompra({
  chave,
  descricao,
  valor,
  situacao,
  parcela,
  edicao,
}: {
  chave: string;
  descricao: string;
  valor: number;
  situacao: Situacao;
  parcela?: { numero: number; total: number };
  edicao?: Edicao;
}) {
  const { abrir } = usePainelLancar();
  const soma = useCelulaSomavel(chave, valor);
  const conteudo = (
    <>
      <span className="min-w-0 flex-1 truncate text-left text-grafite">
        {descricao}
        {parcela ? <span className="numero ml-1 text-cinza">{`${parcela.numero}/${parcela.total}`}</span> : null}
      </span>
      <MarcaSituacao situacao={situacao} />
      <span className={`numero shrink-0 ${corDoValor[situacao]}`}>{formatarNumero(valor)}</span>
    </>
  );
  const classe = `flex w-full min-h-7 items-center gap-1.5 rounded-[3px] px-2 ${soma.selecionada ? classeSelecionada : ""}`;
  const aria = `${descricao}, ${formatarNumero(valor)}, ${situacao === "paga" ? "pago" : situacao === "atrasada" ? "atrasado" : "previsto"}`;
  // Sem edição (ajustes), a célula só responde à soma.
  return (
    <button
      type="button"
      onClick={(e) => soma.aoClicar(e) || (edicao ? abrir({ edicao }) : undefined)}
      aria-pressed={soma.modo ? soma.selecionada : undefined}
      className={`${classe} hover:outline hover:outline-1 hover:outline-tinta ${soma.selecionada ? "" : "hover:bg-papel"} ${edicao || soma.modo ? "" : "cursor-default"}`}
      title={aria}
      aria-label={edicao && !soma.modo ? `Editar ${aria}` : aria}
    >
      {conteudo}
    </button>
  );
}

/** Célula de provisão: estimativa, em itálico e com "≈", para não se confundir com compra real. */
export function CelulaProvisao({ chave, provisao, restante }: { chave: string; provisao: EdicaoProvisao; restante: number }) {
  const { abrir } = usePainelLancar();
  // Encerrada não conta no saldo, então entra na soma como zero.
  const soma = useCelulaSomavel(chave, provisao.encerrada ? 0 : restante);
  return (
    <button
      type="button"
      onClick={(e) => soma.aoClicar(e) || abrir({ provisao })}
      aria-pressed={soma.modo ? soma.selecionada : undefined}
      className={`flex w-full min-h-7 items-center justify-end gap-1 rounded-[3px] px-2 italic text-grafite hover:outline hover:outline-1 hover:outline-tinta ${soma.selecionada ? classeSelecionada : "hover:bg-papel"}`}
      aria-label={`Editar reserva ${provisao.nome}: resta ${formatarNumero(restante)}`}
    >
      <span className={`numero ${provisao.encerrada ? "text-cinza line-through" : ""}`}>≈ {formatarNumero(restante)}</span>
    </button>
  );
}
