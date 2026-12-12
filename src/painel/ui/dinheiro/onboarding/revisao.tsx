"use client";

import { formatarReais } from "@/painel/dinheiro/lib/formato";

/**
 * As listas da revisão do extrato. Tudo vem marcado: a pessoa desmarca o que não vale e corrige nome, valor e dia
 * (princípio 6: o app faz a parte chata, a pessoa faz a parte consciente).
 */

export type ItemEditavel = {
  id: string;
  usar: boolean;
  descricao: string;
  valor: number | null;
  dia?: number;
  nota?: string;
  /** Rótulo pequeno à direita do nome: a categoria ou "Salário". */
  etiqueta?: string;
};

export function ListaRevisao({
  itens,
  aoMudar,
  comDia = true,
  rotuloValor = "Valor",
}: {
  itens: ItemEditavel[];
  aoMudar: (id: string, mudanca: Partial<ItemEditavel>) => void;
  comDia?: boolean;
  rotuloValor?: string;
}) {
  return (
    <ul className="superficie divide-y divide-linha px-4">
      {itens.map((i) => (
        <li key={i.id} className={`py-3.5 transition-opacity ${i.usar ? "" : "opacity-55"}`}>
          <div className="flex items-start gap-3">
            <input
              type="checkbox"
              checked={i.usar}
              onChange={(e) => aoMudar(i.id, { usar: e.target.checked })}
              aria-label={`Usar ${i.descricao}`}
              className="mt-3 size-5 shrink-0 accent-[#085803]"
            />
            <div className="min-w-0 flex-1 space-y-2">
              <div className="flex items-center gap-2">
                <input
                  value={i.descricao}
                  onChange={(e) => aoMudar(i.id, { descricao: e.target.value })}
                  aria-label="Nome"
                  maxLength={80}
                  className="min-h-11 min-w-0 flex-1 rounded-xl border border-transparent bg-transparent px-2 font-semibold hover:border-linha focus:border-campo"
                />
                {i.etiqueta ? <span className="shrink-0 rounded-full bg-nevoa px-2.5 py-1 text-xs font-medium">{i.etiqueta}</span> : null}
              </div>
              <div className="flex flex-wrap items-center gap-2 pl-2">
                <ValorEmLinha valor={i.valor} aoMudar={(v) => aoMudar(i.id, { valor: v })} rotulo={`${rotuloValor} de ${i.descricao}`} />
                {comDia && i.dia !== undefined ? (
                  <label className="flex items-center gap-1.5 text-sm text-cinza">
                    dia
                    <input
                      type="number"
                      min={1}
                      max={31}
                      inputMode="numeric"
                      value={i.dia}
                      onChange={(e) => aoMudar(i.id, { dia: Math.min(31, Math.max(1, Number(e.target.value) || 1)) })}
                      aria-label={`Dia de ${i.descricao}`}
                      className="numero min-h-10 w-14 rounded-xl border border-campo bg-papel px-2 text-center text-base text-tinta"
                    />
                  </label>
                ) : null}
              </div>
              {i.nota ? <p className="pl-2 text-[0.8125rem] text-cinza">{i.nota}</p> : null}
            </div>
          </div>
        </li>
      ))}
    </ul>
  );
}

/** Campo de valor pequeno, com a mesma máscara do CampoDinheiro (a pessoa digita só números). */
export function ValorEmLinha({ valor, aoMudar, rotulo, grande = false }: { valor: number | null; aoMudar: (v: number | null) => void; rotulo: string; grande?: boolean }) {
  const texto = valor === null ? "" : formatarReais(valor).replace("R$", "").trim();
  return (
    <span className={`inline-flex items-center gap-1 rounded-xl border border-campo bg-papel px-3 ${grande ? "min-h-16 rounded-[1.25rem] px-5" : "min-h-10"}`}>
      <span className={`text-cinza ${grande ? "text-lg" : "text-sm"}`}>R$</span>
      <input
        type="text"
        inputMode={grande ? "text" : "numeric"}
        autoComplete="off"
        aria-label={rotulo}
        placeholder="0,00"
        value={texto}
        onChange={(e) => {
          const bruto = e.target.value;
          const digitos = bruto.replace(/\D/g, "").replace(/^0+/, "").slice(0, 13);
          if (!digitos) return aoMudar(null);
          const negativo = grande && (bruto.includes("-") || bruto.includes("−"));
          aoMudar(negativo ? -Number(digitos) : Number(digitos));
        }}
        onFocus={(e) => {
          const alvo = e.currentTarget;
          requestAnimationFrame(() => alvo.select());
        }}
        className={`numero w-full min-w-0 bg-transparent text-right font-semibold text-tinta outline-none ${grande ? "max-w-[11ch] text-[2rem]" : "max-w-[9ch] text-base"}`}
      />
    </span>
  );
}

/** Soma do que está marcado, para o botão Continuar dizer "R$ 2.473,46 por mês". */
export function somaMarcada(itens: ItemEditavel[]): number {
  return itens.filter((i) => i.usar && i.valor).reduce((s, i) => s + (i.valor ?? 0), 0);
}
