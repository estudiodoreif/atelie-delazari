"use client";

import { Selecao } from "@/painel/ui/dinheiro/ui";
import { normalizarDescricao, sugerirCategoriaPorRegra } from "@/painel/dinheiro/lib/categorias";
import type { Ambiente } from "./contexto";

/** M9: sugere pela última categoria usada na mesma descrição; senão, pela palavra-chave; senão, "Outros". */
export function sugerirCategoria(descricao: string, ambiente: Ambiente): string {
  const visiveis = ambiente.categorias.filter((c) => !c.oculta);
  const doHistorico = ambiente.historicoCategorias[normalizarDescricao(descricao)];
  if (doHistorico && visiveis.some((c) => c.id === doHistorico)) return doHistorico;
  const nome = descricao.trim().length >= 3 ? sugerirCategoriaPorRegra(descricao) : undefined;
  const porRegra = nome ? visiveis.find((c) => c.nome === nome)?.id : undefined;
  return porRegra ?? visiveis.find((c) => c.nome === "Outros")?.id ?? "";
}

/** Seletor de categoria. Nunca impede salvar: sem escolha, vale a sugestão. */
export function SeletorCategoria({
  id,
  ambiente,
  valor,
  aoMudar,
  erro,
}: {
  id: string;
  ambiente: Ambiente;
  valor: string;
  aoMudar: (id: string) => void;
  erro?: string;
}) {
  const opcoes = ambiente.categorias.filter((c) => !c.oculta || c.id === valor);
  if (!opcoes.length) return null;
  return (
    <Selecao id={id} rotulo="Categoria" value={valor} onChange={(e) => aoMudar(e.target.value)} erro={erro}>
      {/* Do ateliê primeiro, depois da casa (12/12/2026): a escolha já ensina de que lado é o gasto. */}
      {(["atelie", "casa"] as const).map((lado) => {
        const doLado = opcoes.filter((c) => (c.lado ?? "casa") === lado);
        return doLado.length ? (
          <optgroup key={lado} label={lado === "atelie" ? "Ateliê" : "Casa"}>
            {doLado.map((c) => (
              <option key={c.id} value={c.id}>
                {c.nome}
              </option>
            ))}
          </optgroup>
        ) : null;
      })}
    </Selecao>
  );
}
