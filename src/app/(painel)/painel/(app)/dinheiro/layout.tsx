import type { ReactNode } from "react";
import { ProvedorDeAvisos } from "@/painel/ui/dinheiro/avisos";
import { ProvedorPainelLancar } from "@/painel/ui/dinheiro/lancar/painel-lancar";
import { FaixaSimulacao } from "@/painel/ui/dinheiro/simular/faixa";
import { garantirCategoriasPadrao } from "@/painel/dinheiro/dados/categorias-padrao";
import { historicoDeCategorias, historicoDeFormas, listarCartoes, listarCategorias, listarClientesPJ, obterConta } from "@/painel/dinheiro/dados/leitura";
import { exigirUsuario } from "@/painel/dinheiro/dados/sessao";
import { dataDeHoje, mesDeHoje } from "@/painel/dinheiro/lib/formato";

/**
 * Dinheiro (23/11/2026): Planej's personal finance, inside the studio. The studio's frame (sidebar, ambientes) is
 * already around it; here come what every Dinheiro screen shares: the notices, the Lançar panel (the ambiente's
 * main action) and the strip that leads back to an open simulation. Without an account yet, the screens that
 * need one send to "Conta e dados", where the Planej backup comes in.
 */
export default async function LayoutDinheiro({ children }: { children: ReactNode }) {
  const usuario = await exigirUsuario();
  const conta = await obterConta(usuario.id);
  if (conta) await garantirCategoriasPadrao(usuario.id);
  const [cartoes, categorias, historicoCategorias, clientesPJ, historicoFormas] = await Promise.all([
    listarCartoes(usuario.id),
    listarCategorias(usuario.id),
    historicoDeCategorias(usuario.id),
    listarClientesPJ(usuario.id),
    historicoDeFormas(usuario.id),
  ]);
  const mesAtual = mesDeHoje();
  const ambiente = {
    cartoes: cartoes
      .filter((c) => !c.arquivado)
      .map((c) => ({ id: c.id, nome: c.nome, diaFechamento: c.diaFechamento, diaVencimento: c.diaVencimento })),
    categorias: categorias.map((c) => ({ id: c.id, nome: c.nome, cor: c.cor, oculta: c.oculta, lado: c.lado })),
    historicoCategorias,
    clientesPJ,
    historicoFormas,
    mesInicio: conta?.mesInicio ?? mesAtual,
    mesAtual,
    hoje: dataDeHoje(),
  };

  return (
    <ProvedorDeAvisos>
      <ProvedorPainelLancar ambiente={ambiente}>
        <div className="dinheiro relative min-w-0 pb-10">
          <FaixaSimulacao />
          {children}
        </div>
      </ProvedorPainelLancar>
    </ProvedorDeAvisos>
  );
}
