import { Check } from "@/painel/ui/dinheiro/simbolos";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Conferidor } from "@/painel/ui/dinheiro/conferir/conferidor";
import { CabecalhoPagina } from "@/painel/ui/dinheiro/pagina";
import { carregarDadosMotor, listarConferencias } from "@/painel/dinheiro/dados/leitura";
import { exigirUsuario } from "@/painel/dinheiro/dados/sessao";
import { dataDeHoje, formatarNumero, mesDeHoje } from "@/painel/dinheiro/lib/formato";
import { calcularProjecao, compararMeses } from "@/painel/dinheiro/motor";
import { INICIO_APP } from "@/painel/dinheiro/lib/rotas";

export const metadata: Metadata = { title: "Conferir" };

/** T28: comparar o saldo do banco com o do app. O número que vale é o saldo realizado: só o que já foi pago e recebido (RM42). */
export default async function PaginaConferir() {
  const usuario = await exigirUsuario();
  const mesAtual = mesDeHoje();
  const [dados, historico] = await Promise.all([carregarDadosMotor(usuario.id), listarConferencias(usuario.id)]);
  if (!dados) redirect(INICIO_APP);
  const projecao = calcularProjecao(dados, { mesAtual, quantidadeMeses: Math.max(1, compararMeses(mesAtual, dados.mesInicio) + 1) });
  const porMes = Object.fromEntries(
    projecao.meses.map((m) => [m.mes, { esperado: m.saldoRealizado, previstos: m.itens.filter((i) => !i.realizado && !i.jaNoSaldoInicial).length }]),
  );

  return (
    <>
      <CabecalhoPagina voltar="/painel/dinheiro/dados" titulo="Conferir com o banco" subtitulo="O saldo do app deve bater com o do banco. Se não bater, você descobre onde está a diferença." />
      <div className="grid gap-4 px-4 pb-8 md:gap-5 md:px-8 lg:grid-cols-[minmax(0,26rem)_minmax(0,1fr)]">
        <Conferidor porMes={porMes} hoje={dataDeHoje()} mesInicio={dados.mesInicio} />

        <section aria-labelledby="historico" className="superficie p-5 md:p-6">
          <h2 id="historico" className="titulo text-[1.25rem]">
            Conferências anteriores
          </h2>
          {historico.length ? (
            <table className="mt-3 w-full text-[0.9375rem]">
              <thead>
                <tr className="border-b border-linha text-left text-sm text-cinza">
                  <th scope="col" className="py-2 font-medium">
                    Data
                  </th>
                  <th scope="col" className="py-2 text-right font-medium">
                    Banco
                  </th>
                  <th scope="col" className="py-2 text-right font-medium">
                    App
                  </th>
                  <th scope="col" className="py-2 text-right font-medium">
                    Diferença
                  </th>
                </tr>
              </thead>
              <tbody>
                {historico.map((c) => {
                  const diferenca = c.saldoBanco - c.saldoEsperado;
                  return (
                    <tr key={c.id} className="border-b border-linha last:border-b-0">
                      <th scope="row" className="numero py-2 text-left font-medium">
                        {c.data.split("-").reverse().join("/")}
                      </th>
                      <td className="numero py-2 text-right">{formatarNumero(c.saldoBanco)}</td>
                      <td className="numero py-2 text-right text-grafite">{formatarNumero(c.saldoEsperado)}</td>
                      <td className="numero py-2 text-right">
                        {diferenca === 0 ? (
                          <span className="inline-flex items-center gap-1 font-semibold text-pago">
                            <Check aria-hidden className="size-3.5" strokeWidth={2.5} /> bateu
                          </span>
                        ) : (
                          <span className="font-semibold text-atrasado">{formatarNumero(diferenca)}</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          ) : (
            <p className="mt-2 text-cinza">Nenhuma conferência ainda. Faça a primeira hoje: leva um minuto.</p>
          )}
        </section>
      </div>
    </>
  );
}
