import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { CategorizarAutomatico, LinhaCategoria, LinhaSemCategoria, NovaCategoria } from "@/painel/ui/dinheiro/categorias/acoes";
import { CabecalhoPagina } from "@/painel/ui/dinheiro/pagina";
import { carregarDadosMotor, listarCategorias, listarSemCategoria } from "@/painel/dinheiro/dados/leitura";
import { exigirUsuario } from "@/painel/dinheiro/dados/sessao";
import { mesDeHoje, nomeDoMes } from "@/painel/dinheiro/lib/formato";
import { calcularProjecao, compararMeses } from "@/painel/dinheiro/motor";
import { INICIO_APP } from "@/painel/dinheiro/lib/rotas";

export const metadata: Metadata = { title: "Categorias" };

/** T45: categorias (renomear, criar, esconder) e o que ainda está sem categoria, para categorizar em lote. */
export default async function PaginaCategorias() {
  const usuario = await exigirUsuario();
  const mesAtual = mesDeHoje();
  const [dados, categorias, semCategoria] = await Promise.all([carregarDadosMotor(usuario.id), listarCategorias(usuario.id), listarSemCategoria(usuario.id)]);
  if (!dados) redirect(INICIO_APP);
  const projecao = calcularProjecao(dados, { mesAtual, quantidadeMeses: Math.max(1, compararMeses(mesAtual, dados.mesInicio) + 1) });
  const atual = projecao.meses.at(-1)!;
  const gastoPorCategoria = new Map<string, number>();
  for (const i of atual.itens) {
    if (i.grupo === "receita" || i.grupo === "ajuste" || i.jaNoSaldoInicial || !i.categoriaId) continue;
    gastoPorCategoria.set(i.categoriaId, (gastoPorCategoria.get(i.categoriaId) ?? 0) + i.valor);
  }
  const visiveis = categorias.filter((c) => !c.oculta);
  const ocultas = categorias.filter((c) => c.oculta);
  const opcoes = visiveis.map((c) => ({ id: c.id, nome: c.nome }));

  return (
    <>
      <CabecalhoPagina voltar="/painel/dinheiro/dados" titulo="Categorias" subtitulo="Para onde vai o dinheiro. A categoria é sugerida pela descrição, e você pode trocar." />
      <div className="grid grid-cols-[minmax(0,1fr)] gap-4 px-4 pb-8 md:gap-5 md:px-8 xl:grid-cols-2">
        <section aria-labelledby="lista" className="superficie p-5 md:p-6">
          <div className="flex flex-wrap items-end justify-between gap-x-3 gap-y-1 border-b border-linha pb-3">
            <h2 id="lista" className="titulo text-[1.25rem]">
              Suas categorias
            </h2>
            <span className="text-sm text-cinza">gasto em {nomeDoMes(mesAtual).toLowerCase()}</span>
          </div>
          {(["atelie", "casa"] as const).map((lado) => {
            const doLado = visiveis.filter((c) => c.lado === lado);
            return doLado.length ? (
              <div key={lado} className="pt-4">
                <h3 className="text-[0.8125rem] font-semibold text-cinza">{lado === "atelie" ? "Do ateliê" : "Da casa"}</h3>
                <ul className="divide-y divide-linha">
                  {doLado.map((c) => (
                    <LinhaCategoria key={c.id} categoria={c} gasto={gastoPorCategoria.get(c.id) ?? 0} />
                  ))}
                </ul>
              </div>
            ) : null;
          })}
          <p className="mt-3 text-sm text-cinza">
            Toque em <strong className="font-semibold text-tinta">Ateliê</strong> ou <strong className="font-semibold text-tinta">Casa</strong> para trocar o lado. O Início mostra
            quanto o ateliê deu e quanto a casa gastou, para os dois não se misturarem.
          </p>
          <NovaCategoria />
          {ocultas.length ? (
            <details className="mt-4 border-t border-linha pt-3">
              <summary className="cursor-pointer text-sm font-medium">Escondidas ({ocultas.length})</summary>
              <ul className="divide-y divide-linha">
                {ocultas.map((c) => (
                  <LinhaCategoria key={c.id} categoria={c} gasto={0} />
                ))}
              </ul>
            </details>
          ) : null}
        </section>

        <section aria-labelledby="sem" className="superficie p-5 md:p-6">
          <div className="flex flex-wrap items-end justify-between gap-3 border-b border-linha pb-3">
            <div>
              <h2 id="sem" className="titulo text-[1.25rem]">
                Sem categoria
              </h2>
              <p className="text-sm text-cinza">Escolha uma vez por descrição: vale para todos os lançamentos iguais.</p>
            </div>
            {semCategoria.length ? <CategorizarAutomatico /> : null}
          </div>
          {semCategoria.length ? (
            <ul className="divide-y divide-linha">
              {semCategoria.map((g) => (
                <LinhaSemCategoria key={g.descricao} grupo={g} opcoes={opcoes} />
              ))}
            </ul>
          ) : (
            <p className="py-4 text-cinza">Tudo categorizado.</p>
          )}
        </section>
      </div>
    </>
  );
}
