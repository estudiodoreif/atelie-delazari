"use client";

import { Copy } from "@/painel/ui/dinheiro/simbolos";
import { useState, useTransition } from "react";
import { Botao, BotaoAcao, Selecao } from "@/painel/ui/dinheiro/ui";
import { levarParaOutroMes } from "@/painel/dinheiro/dados/acoes";
import { mesLongo } from "@/painel/dinheiro/lib/formato";
import { somarMeses, type Mes } from "@/painel/dinheiro/motor";
import type { Ambiente } from "./contexto";
import { opcoesDeMes } from "./meses";

/**
 * Duplicar um lançamento em outro mês (pedido de 09/10/2026): o mesmo gasto, como o Alt ao arrastar na Projeção, e
 * o caminho no celular e pelo teclado. Duplica o que está salvo; com alterações no formulário, pede para salvar antes.
 */
export function DuplicarLancamento({
  id,
  mes,
  noCartao,
  alterado,
  ambiente,
  aoDuplicar,
}: {
  id: string;
  mes: Mes;
  noCartao: boolean;
  alterado: boolean;
  ambiente: Ambiente;
  aoDuplicar: (novoId: string, para: Mes) => void;
}) {
  const [aberto, setAberto] = useState(false);
  const [para, setPara] = useState(somarMeses(mes, 1));
  const [erro, setErro] = useState<string>();
  const [pendente, iniciar] = useTransition();

  if (!aberto) {
    return (
      <BotaoAcao icone={Copy} disabled={alterado} title={alterado ? "Salve as alterações antes de duplicar." : undefined} onClick={() => setAberto(true)}>
        Duplicar em outro mês
      </BotaoAcao>
    );
  }
  return (
    <div className="w-full space-y-3 border border-linha p-4 rounded-[1.25rem]">
      <Selecao id="duplicar-mes" rotulo={noCartao ? "Duplicar na fatura de" : "Duplicar em"} value={para} onChange={(e) => setPara(e.target.value)} erro={erro}>
        {opcoesDeMes(ambiente, para).map((m) => (
          <option key={m} value={m}>
            {mesLongo(m)}
          </option>
        ))}
      </Selecao>
      <div className="flex flex-wrap gap-2">
        <Botao
          carregando={pendente}
          onClick={() =>
            iniciar(async () => {
              const r = await levarParaOutroMes({ id, mes: para, copiar: true });
              if (!r.ok) return setErro(r.erro);
              aoDuplicar(r.dados.id, para);
            })
          }
        >
          <Copy aria-hidden className="size-4" />
          Duplicar
        </Botao>
        <Botao variante="secundario" onClick={() => setAberto(false)}>
          Voltar
        </Botao>
      </div>
    </div>
  );
}
