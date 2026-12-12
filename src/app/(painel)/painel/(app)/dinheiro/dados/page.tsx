import type { Metadata } from "next";
import Link from "next/link";
import { RecomecarFinancas, RestaurarBackup } from "@/painel/ui/dinheiro/configuracoes/backup";
import { EditarConta } from "@/painel/ui/dinheiro/configuracoes/conta";
import { BlocoConfiguracao, PaginaConfiguracao } from "@/painel/ui/dinheiro/configuracoes/pagina";
import { carregarDadosMotor, obterConta } from "@/painel/dinheiro/dados/leitura";
import { exigirUsuario } from "@/painel/dinheiro/dados/sessao";
import { formatarReais, mesDeHoje } from "@/painel/dinheiro/lib/formato";
import { calcularProjecao, compararMeses } from "@/painel/dinheiro/motor";

export const metadata: Metadata = { title: "Conta e dados" };

const botaoArquivo = "inline-flex min-h-11 items-center rounded-[10px] bg-[var(--pill)] px-5 text-[14px] font-medium hover:bg-[var(--pill-hover)]";

/**
 * Dinheiro (23/11/2026): Planej's "Conta corrente" and "Dados e privacidade" in one page. Restoring a backup is how
 * the data comes from Planej (Planej → Configurações → Dados → Baixar backup, then upload it here); it replaces
 * everything in the Dinheiro area, so it sits apart, with the warning.
 */
export default async function PaginaDados() {
  const usuario = await exigirUsuario();
  const [conta, dados] = await Promise.all([obterConta(usuario.id), carregarDadosMotor(usuario.id)]);
  const mesAtual = mesDeHoje();
  const saldoAtual =
    conta && dados && compararMeses(mesAtual, dados.mesInicio) >= 0
      ? calcularProjecao(dados, { mesAtual, quantidadeMeses: compararMeses(mesAtual, dados.mesInicio) + 1 }).meses.at(-1)!.saldoRealizado
      : conta?.saldoInicial;
  const dataInicio = conta
    ? new Intl.DateTimeFormat("pt-BR", { day: "numeric", month: "long", year: "numeric", timeZone: "America/Sao_Paulo" }).format(conta.criadoEm)
    : "";

  return (
    <PaginaConfiguracao titulo="Conta e dados" subtitulo="A conta corrente e o backup das suas finanças.">
      {conta ? (
        <>
          <BlocoConfiguracao id="saldo-atual" titulo="Saldo atual">
            <p className={`titulo numero text-[2.25rem] ${saldoAtual! < 0 ? "text-negativo" : ""}`}>{formatarReais(saldoAtual!)}</p>
            <p className="mt-1 text-sm text-cinza">
              O que deve estar na conta hoje: o saldo inicial, mais o que já entrou, menos o que já saiu. Para comparar com o banco, use o{" "}
              <Link href="/painel/dinheiro/conferir" className="font-medium text-tinta underline underline-offset-4">
                Conferir
              </Link>
              .
            </p>
          </BlocoConfiguracao>
          <BlocoConfiguracao id="conta" titulo="Como a conta começou">
            <EditarConta conta={{ nome: conta.nome, saldoInicial: conta.saldoInicial, mesInicio: conta.mesInicio, dataInicio }} />
          </BlocoConfiguracao>
        </>
      ) : (
        <BlocoConfiguracao id="comecar" titulo="Ainda sem conta">
          <p className="text-[0.9375rem] text-cinza">
            <Link href="/painel/dinheiro/comecar" className="font-medium text-tinta underline underline-offset-4">
              Comece suas finanças
            </Link>{" "}
            com o extrato do banco ou só com o saldo de hoje. Se já tem um backup daqui, restaure abaixo.
          </p>
        </BlocoConfiguracao>
      )}

      <BlocoConfiguracao id="restaurar" titulo="Restaurar de um backup">
        <p className="mb-3 text-[0.9375rem] text-cinza">
          Envie um backup baixado em Exportar. Restaurar{" "}
          <strong className="font-semibold text-tinta">substitui todas as suas finanças</strong> pelas do arquivo, sem desfazer.
        </p>
        <RestaurarBackup />
      </BlocoConfiguracao>

      {conta ? (
        <BlocoConfiguracao id="recomecar" titulo="Recomeçar pelo extrato">
          <p className="mb-3 text-[0.9375rem] text-cinza">
            Começou à mão e agora quer usar o extrato do banco? Recomeçar apaga as finanças daqui (com backup antes) e abre o Começar de novo.
          </p>
          <RecomecarFinancas />
        </BlocoConfiguracao>
      ) : null}

      {conta ? (
        <BlocoConfiguracao id="seus-dados" titulo="Exportar">
          <p className="text-[0.9375rem] text-cinza">Uma planilha com tudo, ou o backup completo para guardar.</p>
          <div className="mt-4 flex flex-wrap gap-2">
            <a href="/painel/dinheiro/api/exportar" className={botaoArquivo}>
              Exportar tudo em CSV
            </a>
            <a href="/painel/dinheiro/api/backup" className={botaoArquivo}>
              Baixar backup completo
            </a>
          </div>
        </BlocoConfiguracao>
      ) : null}
    </PaginaConfiguracao>
  );
}
