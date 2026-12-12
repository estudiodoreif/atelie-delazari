import type { Metadata } from "next";
import { TelaInvestimentos, type DadosDaSimulacao } from "@/painel/ui/dinheiro/investimentos/tela";
import { carregarCarteira } from "@/painel/dinheiro/dados/investimentos";
import { carregarDadosMotor, listarCategorias } from "@/painel/dinheiro/dados/leitura";
import { exigirUsuario } from "@/painel/dinheiro/dados/sessao";
import { dataDeHoje, diasQueFaltamNoMes } from "@/painel/dinheiro/lib/formato";
import { calcularProjecao, compararMeses, somarMeses } from "@/painel/dinheiro/motor";
import { aportesPlanejados } from "@/painel/dinheiro/motor/crescimento";

export const metadata: Metadata = { title: "Investimentos" };

/** Até onde a simulação olha: o mês atual e mais 5 anos. */
const MESES_DA_SIMULACAO = 61;

/**
 * Investimentos (29/11/2026): o CDB e os dólares, com o valor de hoje e o crescimento dia a dia. Desde 03/12, também
 * a simulação do que vem: os aportes planejados nos meses (categoria Investimento) rendendo pelo CDI de hoje.
 */
export default async function PaginaInvestimentos() {
  const usuario = await exigirUsuario();
  const hoje = dataDeHoje();
  const mesAtual = hoje.slice(0, 7);
  const [carteira, dados, categorias] = await Promise.all([carregarCarteira(usuario.id, hoje), carregarDadosMotor(usuario.id), listarCategorias(usuario.id)]);
  const categoriaInvestimento = categorias.find((c) => c.nome === "Investimento")?.id ?? null;

  // "Com o que está na conta": o mesmo "Na conta hoje" do Início. E os meses à frente, para os aportes planejados.
  let saldoConta: number | null = null;
  let aportes: DadosDaSimulacao["aportes"] = [];
  if (dados && compararMeses(mesAtual, dados.mesInicio) >= 0) {
    const ultimo = somarMeses(mesAtual, MESES_DA_SIMULACAO - 1);
    const projecao = calcularProjecao(dados, { mesAtual, quantidadeMeses: compararMeses(ultimo, dados.mesInicio) + 1 });
    saldoConta = projecao.meses.find((m) => m.mes === mesAtual)?.saldoRealizado ?? null;
    aportes = aportesPlanejados(projecao.meses, categoriaInvestimento, mesAtual);
  }

  const diaDoMes = Number(hoje.slice(8, 10));
  const faltam = diasQueFaltamNoMes(hoje);
  const simulacao: DadosDaSimulacao = {
    mesAtual,
    meses: MESES_DA_SIMULACAO,
    aportes,
    temCategoria: categoriaInvestimento !== null,
    // O que ainda falta do mês, depois de hoje.
    fracaoDoMesAtual: Math.max(0, faltam - 1) / (diaDoMes + faltam - 1),
  };
  return <TelaInvestimentos carteira={carteira} mesInicio={dados?.mesInicio ?? mesAtual} saldoConta={saldoConta} simulacao={simulacao} />;
}
