"use client";

import { usePainelLancar, type EdicaoProvisao } from "@/painel/ui/dinheiro/lancar/contexto";
import { formatarNumero } from "@/painel/dinheiro/lib/formato";

/**
 * Provisões de um bloco: estimativas que ainda não aconteceram, separadas das compras.
 * Mostram quanto já foi gasto e quanto resta; só o que resta entra no saldo (RM28, RM29).
 */
export function ListaProvisoes({ provisoes }: { provisoes: EdicaoProvisao[] }) {
  const { abrir } = usePainelLancar();
  return (
    <ul className="divide-y divide-dashed divide-linha">
      {provisoes.map((p) => {
        const resta = Math.max(0, p.estimado - p.abatido);
        return (
          <li key={p.provisaoId}>
            <button
              type="button"
              onClick={() => abrir({ provisao: p })}
              className="flex min-h-11 w-full items-center gap-3 py-2 text-left hover:bg-nevoa"
              aria-label={`Editar reserva ${p.nome}: resta ${formatarNumero(resta)} de ${formatarNumero(p.estimado)}`}
            >
              <span className="min-w-0 flex-1">
                <span className="block italic">{p.nome}</span>
                <span className="block text-sm text-cinza">
                  {p.encerrada
                    ? `Encerrada: sobrou ${formatarNumero(resta)}`
                    : p.abatido
                      ? `Gasto ${formatarNumero(p.abatido)} de ${formatarNumero(p.estimado)}`
                      : `Estimado ${formatarNumero(p.estimado)}`}
                </span>
              </span>
              <span className={`numero italic ${p.encerrada ? "text-cinza line-through" : "text-grafite"}`}>≈ {formatarNumero(resta)}</span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}
