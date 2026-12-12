import type { Metadata } from "next";
import { BotaoLancar } from "@/painel/ui/dinheiro/lancar/botao-lancar";
import { CabecalhoPagina } from "@/painel/ui/dinheiro/pagina";
import { LinhaRecebimento } from "@/painel/ui/dinheiro/pj/linha-recebimento";
import { listarRecebimentosPJ } from "@/painel/dinheiro/dados/leitura";
import { exigirUsuario } from "@/painel/dinheiro/dados/sessao";
import { formatarReais, mesDeHoje, mesLongo } from "@/painel/dinheiro/lib/formato";
import { compararMeses } from "@/painel/dinheiro/motor";

export const metadata: Metadata = { title: "Recebimentos do ateliê" };

/**
 * T26: recebimentos PJ de cada mês, com cliente, valor e situação, e o total do mês que entra como receita PJ
 * (RM15: previstos e recebidos). Previsto num mês que já passou aparece como atrasado.
 */
export default async function PaginaPJ() {
  const usuario = await exigirUsuario();
  const recebimentos = await listarRecebimentosPJ(usuario.id);
  const mesAtual = mesDeHoje();
  const meses = [...new Set(recebimentos.map((r) => r.mes))];
  const atrasados = recebimentos.filter((r) => r.situacao === "prevista" && compararMeses(r.mes, mesAtual) < 0);

  return (
    <>
      <CabecalhoPagina voltar="/painel/dinheiro/dados" titulo="Recebimentos do ateliê" subtitulo="O que os pedidos e as vendas vão pagar, mês a mês. Os pedidos confirmados entram sozinhos: o sinal e o restante.">
        <BotaoLancar pedido={{ tipo: "receita", tipoReceita: "pj" }} rotulo="Novo recebimento" />
      </CabecalhoPagina>
      <div className="space-y-4 px-4 pb-10 md:px-8">
        {atrasados.length ? (
          <p role="status" className="border border-atrasado bg-atrasado-fundo px-5 py-3 text-atrasado">
            {atrasados.length === 1 ? "1 recebimento continua previsto" : `${atrasados.length} recebimentos continuam previstos`} em meses que já
            passaram. Marque o que já entrou para o saldo bater com o banco.
          </p>
        ) : null}
        {meses.length ? (
          meses.map((mes) => {
            const doMes = recebimentos.filter((r) => r.mes === mes);
            const total = doMes.reduce((s, r) => s + r.valor, 0);
            return (
              <section key={mes} aria-labelledby={`pj-${mes}`} className="superficie p-5 md:p-6">
                <div className="flex flex-wrap items-baseline justify-between gap-3 border-b border-linha pb-3">
                  <h2 id={`pj-${mes}`} className="titulo text-[1.25rem] first-letter:uppercase">
                    {mesLongo(mes)}
                  </h2>
                  <p className="text-right">
                    <span className="block text-sm text-grafite">Do ateliê no mês</span>
                    <span className="numero text-[1.25rem] font-bold">{formatarReais(total)}</span>
                  </p>
                </div>
                <ul className="divide-y divide-linha">
                  {doMes.map((r) => (
                    <LinhaRecebimento key={r.id} r={r} atrasado={compararMeses(r.mes, mesAtual) < 0} />
                  ))}
                </ul>
              </section>
            );
          })
        ) : (
          <div className="superficie space-y-3 p-5">
            <p className="text-grafite">
              Nenhum recebimento ainda. Ao confirmar um pedido, o sinal e o restante aparecem aqui; uma venda avulsa, lance pelo botão acima.
              Tudo já conta na projeção.
            </p>
            <BotaoLancar pedido={{ tipo: "receita", tipoReceita: "pj" }} rotulo="Lançar o primeiro recebimento" variante="secundario" />
          </div>
        )}
      </div>
    </>
  );
}
