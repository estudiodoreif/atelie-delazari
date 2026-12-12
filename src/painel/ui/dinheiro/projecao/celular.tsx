import { ListaMesesCelular, type MesDaLista } from "./lista-meses";
import Link from "next/link";
import { formatarReais, mesCurto, mesLongo, nomeDoMes } from "@/painel/dinheiro/lib/formato";
import type { MesProjetado } from "@/painel/dinheiro/motor";

/**
 * Celular (T20): barras do saldo final de cada mês. Tocar numa barra leva ao mês.
 * Negativo desce abaixo da linha do zero, hachurado, para não depender de cor.
 */
export function BarrasSaldo({ meses }: { meses: MesProjetado[] }) {
  const maior = Math.max(1, ...meses.map((m) => Math.abs(m.saldoFinal)));
  const temNegativo = meses.some((m) => m.saldoFinal < 0);
  const alturaPositiva = temNegativo ? 72 : 112;
  const alturaNegativa = temNegativo ? 40 : 0;

  return (
    <figure className="superficie p-4 pb-3">
      <figcaption className="sr-only">Saldo final de cada mês</figcaption>
      <ol className="flex items-stretch gap-1.5" style={{ height: alturaPositiva + alturaNegativa + 24 }}>
        {meses.map((m) => {
          const negativo = m.saldoFinal < 0;
          const altura = Math.max(2, Math.round((Math.abs(m.saldoFinal) / maior) * (negativo ? alturaNegativa : alturaPositiva)));
          return (
            <li key={m.mes} className="flex min-w-0 flex-1 flex-col">
              <Link
                href={`/painel/dinheiro/mes/${m.mes}`}
                aria-label={`${mesLongo(m.mes)}: saldo final ${formatarReais(m.saldoFinal)}${negativo ? ", negativo" : ""}`}
                className="group flex flex-1 flex-col"
              >
                <span className="flex items-end" style={{ height: alturaPositiva }}>
                  {!negativo ? (
                    <span className={`w-full rounded-t-lg ${m.tempo === "atual" ? "bg-[var(--accent)]" : "bg-floresta/20 group-hover:bg-floresta/40"} transition-colors`} style={{ height: altura }} />
                  ) : null}
                </span>
                <span className="border-t border-linha" style={{ height: alturaNegativa }}>
                  {negativo ? (
                    <span
                      className="block w-full border border-negativo bg-[repeating-linear-gradient(135deg,var(--negativo)_0_2px,transparent_2px_5px)]"
                      style={{ height: altura }}
                    />
                  ) : null}
                </span>
                <span className={`mt-1 block truncate text-center text-xs ${m.tempo === "atual" ? "font-semibold" : "text-cinza"}`}>
                  {mesCurto(m.mes).split(" ")[0]}
                </span>
              </Link>
            </li>
          );
        })}
      </ol>
    </figure>
  );
}

/** Celular (T20): lista de meses em sanfona. Prepara a composição de cada mês para o componente do navegador. */
export function ListaMeses({ meses, nomesCartoes, abertos }: { meses: MesProjetado[]; nomesCartoes: Map<string, string>; abertos: string[] }) {
  const lista: MesDaLista[] = meses.map((m) => ({
    mes: m.mes,
    nome: nomeDoMes(m.mes),
    ano: m.mes.slice(0, 4),
    atual: m.tempo === "atual",
    entra: m.receitas.total,
    sai: m.fixas + m.debito + m.totalFaturas + m.totalProvisoes,
    saldoAnterior: m.saldoAnterior,
    saldoFinal: m.saldoFinal,
    grupos: [
      { chave: "receitas", rotulo: "Receitas", valor: m.receitas.total, ancora: "receitas" },
      { chave: "fixas", rotulo: "Fixas", valor: m.fixas, ancora: "fixas" },
      { chave: "debito", rotulo: "Débito", valor: m.debito, ancora: "debito" },
      ...m.faturas.map((f) => ({ chave: `cartao-${f.cartaoId}`, rotulo: `Fatura ${nomesCartoes.get(f.cartaoId) ?? "cartão"}`, valor: f.total, ancora: `cartao-${f.cartaoId}` })),
      ...(m.totalProvisoes ? [{ chave: "provisoes", rotulo: "Reservas (restante)", valor: m.totalProvisoes, ancora: "provisoes" }] : []),
      ...(m.ajustes ? [{ chave: "ajustes", rotulo: "Ajustes", valor: m.ajustes, ancora: "ajustes" }] : []),
    ],
  }));
  return <ListaMesesCelular meses={lista} inicial={abertos} />;
}
