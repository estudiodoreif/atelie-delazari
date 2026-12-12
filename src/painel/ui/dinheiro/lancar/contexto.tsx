"use client";

import { createContext, useContext } from "react";
import type { Mes } from "@/painel/dinheiro/motor";

/** Dados de um item existente, para abrir o painel em modo edição (P02). */
export type Edicao =
  | {
      origem: "lancamento";
      id: string;
      descricao: string;
      valor: number;
      /** "fixa", "debito" ou o id do cartão */
      forma: string;
      mes: Mes;
      situacao: "prevista" | "paga";
      estorno: boolean;
      observacao: string | null;
      data: string | null;
      provisaoId: string | null;
      categoriaId: string | null;
    }
  | {
      origem: "receita" | "recebimentoPJ";
      id: string;
      tipo: "salario" | "outras" | "resgate" | "pj";
      descricao: string | null;
      valor: number;
      mes: Mes;
      situacao: "prevista" | "recebida";
    }
  | {
      /** Uma ocorrência de um recorrente num mês (P03: só este mês ou deste mês em diante). */
      origem: "recorrente";
      recorrenteId: string;
      mes: Mes;
      natureza: "despesa" | "receita";
      descricao: string;
      valor: number;
      realizado: boolean;
      /** Repete no débito (não é conta fixa): a tela fala em "parar de repetir". */
      noDebito?: boolean;
    }
  | {
      /** Uma parcela de compra parcelada (P04). */
      origem: "parcela";
      compraId: string;
      numero: number;
      total: number;
      mes: Mes;
      descricao: string;
      valor: number;
      realizado: boolean;
    };

/** Uma provisão num mês (M8): estimativa que ainda não aconteceu. */
export type EdicaoProvisao = {
  provisaoId: string;
  mes: Mes;
  nome: string;
  estimado: number;
  abatido: number;
  /** "fixa", "debito" ou o id do cartão */
  forma: string;
  repete: boolean;
  encerrada: boolean;
};

/** O molde de um recorrente, para editar na tela Recorrentes. */
export type MoldeEdicao = {
  id: string;
  natureza: "despesa" | "receita";
  descricao: string;
  valor: number;
  /** "fixa", "debito" ou o id do cartão */
  forma?: string;
  tipoReceita?: "salario" | "outras" | "resgate";
  mesInicio: Mes;
  mesFim?: Mes;
  diaVencimento?: number | null;
  categoriaId?: string | null;
};

export type TipoPainel = "despesa" | "receita" | "recorrente";

export type PedidoPainel = {
  tipo?: TipoPainel;
  mes?: Mes;
  forma?: string;
  edicao?: Edicao;
  molde?: MoldeEdicao;
  provisao?: EdicaoProvisao;
  /** Abrir a despesa já marcada como provisão. */
  comoProvisao?: boolean;
  /** Abrir a receita já num tipo (ex.: "pj" na tela Recebimentos PJ). */
  tipoReceita?: "salario" | "outras" | "resgate" | "pj";
  /** O que o lançar por frase já entendeu, para o formulário completo abrir preenchido (item 3.2). */
  rascunho?: Rascunho;
};

export type Rascunho = {
  descricao?: string;
  valor?: number;
  /** "debito", "fixa" ou o id do cartão. */
  forma?: string;
  data?: string;
  mes?: Mes;
  categoriaId?: string | null;
  parcelas?: number;
  valorEhParcela?: boolean;
  estorno?: boolean;
};

export type CartaoAmbiente = { id: string; nome: string; diaFechamento: number | null; diaVencimento: number | null };

export type CategoriaAmbiente = { id: string; nome: string; cor: number | null; oculta: boolean; lado?: "casa" | "atelie" };

export type Ambiente = {
  cartoes: CartaoAmbiente[];
  categorias: CategoriaAmbiente[];
  /** Última categoria usada por descrição normalizada (sugestão do M9). */
  historicoCategorias: Record<string, string>;
  /** Clientes de recebimentos PJ já usados, do mais recente para o mais antigo (sugestão no Lançar). */
  clientesPJ: string[];
  /** Forma usada da última vez por descrição normalizada ("debito", "fixa" ou id do cartão), para o lançar por frase. */
  historicoFormas: Record<string, string>;
  mesInicio: Mes;
  mesAtual: Mes;
  /** Hoje em São Paulo, "AAAA-MM-DD". */
  hoje: string;
};

export const ContextoPainel = createContext<{ abrir: (pedido?: PedidoPainel) => void; ambiente: Ambiente } | null>(null);

export function usePainelLancar() {
  const c = useContext(ContextoPainel);
  if (!c) throw new Error("usePainelLancar fora do ProvedorPainelLancar");
  return c;
}
