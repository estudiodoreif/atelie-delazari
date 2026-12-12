"use client";

import { CalendarX2, Pencil, Trash2 } from "@/painel/ui/dinheiro/simbolos";
import { useState, useTransition } from "react";
import { useAvisar } from "@/painel/ui/dinheiro/avisos";
import { usePainelLancar, type MoldeEdicao } from "@/painel/ui/dinheiro/lancar/contexto";
import { opcoesDeMes } from "@/painel/ui/dinheiro/lancar/meses";
import { Botao, BotaoAcao } from "@/painel/ui/dinheiro/ui";
import { encerrarRecorrente, excluirRecorrente } from "@/painel/dinheiro/dados/acoes-recorrentes";
import { mesLongo } from "@/painel/dinheiro/lib/formato";
import { compararMeses } from "@/painel/dinheiro/motor";

/** Editar, encerrar (RM21) ou excluir (P11) uma conta fixa. */
export function AcoesRecorrente({ molde, mesPadraoEncerrar }: { molde: MoldeEdicao; mesPadraoEncerrar: string }) {
  const { abrir, ambiente } = usePainelLancar();
  const avisar = useAvisar();
  const [modo, setModo] = useState<"nada" | "encerrar" | "excluir">("nada");
  const [mes, setMes] = useState(compararMeses(mesPadraoEncerrar, molde.mesInicio) > 0 ? mesPadraoEncerrar : molde.mesInicio);
  const [pendente, iniciar] = useTransition();

  if (modo === "encerrar") {
    const opcoes = opcoesDeMes(ambiente).filter((m) => compararMeses(m, molde.mesInicio) > 0);
    return (
      <div className="flex w-full flex-wrap items-center gap-2 rounded-controle bg-nevoa p-3">
        <label htmlFor={`encerrar-${molde.id}`} className="text-sm font-medium">
          Some a partir de
        </label>
        <select id={`encerrar-${molde.id}`} value={mes} onChange={(e) => setMes(e.target.value)} className="min-h-10 border border-campo bg-papel px-2 text-base rounded-[var(--raio)]">
          {opcoes.map((m) => (
            <option key={m} value={m}>
              {mesLongo(m)}
            </option>
          ))}
        </select>
        <Botao
          variante="principal"
          carregando={pendente}
          onClick={() =>
            iniciar(async () => {
              const r = await encerrarRecorrente({ id: molde.id, mes });
              if (!r.ok) return avisar({ texto: r.erro, tipo: "erro" });
              setModo("nada");
              avisar({ texto: `${molde.descricao} encerrada a partir de ${mesLongo(mes)}.` });
            })
          }
        >
          Encerrar
        </Botao>
        <Botao variante="secundario" onClick={() => setModo("nada")}>
          Cancelar
        </Botao>
      </div>
    );
  }

  if (modo === "excluir") {
    return (
      <div role="alertdialog" aria-label={`Excluir ${molde.descricao}`} className="w-full rounded-controle border-2 border-negativo p-3">
        <p className="font-medium">Excluir {molde.descricao} de todos os meses, inclusive os já pagos?</p>
        <p className="text-sm text-grafite">Para parar daqui em diante e manter o histórico, use Encerrar.</p>
        <div className="mt-3 flex flex-wrap gap-2">
          <Botao
            variante="perigo"
            carregando={pendente}
            onClick={() =>
              iniciar(async () => {
                const r = await excluirRecorrente({ id: molde.id });
                if (!r.ok) return avisar({ texto: r.erro, tipo: "erro" });
                avisar({ texto: `${molde.descricao} excluída.` });
              })
            }
          >
            Excluir
          </Botao>
          <Botao variante="secundario" onClick={() => setModo("encerrar")}>
            Encerrar
          </Botao>
          <Botao variante="secundario" onClick={() => setModo("nada")}>
            Cancelar
          </Botao>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-wrap gap-1.5">
      <BotaoAcao icone={Pencil} aria-label={`Editar ${molde.descricao}`} onClick={() => abrir({ molde })}>
        Editar
      </BotaoAcao>
      {molde.mesFim ? null : (
        <BotaoAcao icone={CalendarX2} aria-label={`Encerrar ${molde.descricao}`} onClick={() => setModo("encerrar")}>
          Encerrar
        </BotaoAcao>
      )}
      <BotaoAcao perigo icone={Trash2} aria-label={`Excluir ${molde.descricao}`} onClick={() => setModo("excluir")}>
        Excluir
      </BotaoAcao>
    </div>
  );
}
