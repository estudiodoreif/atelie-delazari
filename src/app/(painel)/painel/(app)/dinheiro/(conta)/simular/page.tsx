import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { CabecalhoPagina } from "@/painel/ui/dinheiro/pagina";
import { Simulador } from "@/painel/ui/dinheiro/simular/simulador";
import { carregarDadosMotor, listarCartoes } from "@/painel/dinheiro/dados/leitura";
import { exigirUsuario } from "@/painel/dinheiro/dados/sessao";
import { dataDeHoje, mesDeHoje } from "@/painel/dinheiro/lib/formato";
import { INICIO_APP } from "@/painel/dinheiro/lib/rotas";

export const metadata: Metadata = { title: "Simular" };

/**
 * T27: testar gastos antes de fazê-los, um ou vários juntos (cenário, RM33). O motor roda no navegador, então tudo
 * se recalcula enquanto se digita (stack, regra 4).
 */
export default async function PaginaSimular() {
  const usuario = await exigirUsuario();
  const [dados, cartoes] = await Promise.all([carregarDadosMotor(usuario.id), listarCartoes(usuario.id)]);
  if (!dados) redirect(INICIO_APP);
  return (
    <>
      <CabecalhoPagina voltar="/painel/dinheiro/dados" titulo="Simular" subtitulo="Junte um ou vários gastos e veja o efeito em cada mês antes de decidir. Nada muda até você lançar." />
      <div className="px-4 pb-8 md:px-8">
        <Simulador
          dados={dados}
          mesAtual={mesDeHoje()}
          hoje={dataDeHoje()}
          cartoes={cartoes.filter((c) => !c.arquivado).map((c) => ({ id: c.id, nome: c.nome, diaFechamento: c.diaFechamento, diaVencimento: c.diaVencimento }))}
        />
      </div>
    </>
  );
}
