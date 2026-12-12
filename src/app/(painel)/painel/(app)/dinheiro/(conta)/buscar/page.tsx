import type { Metadata } from "next";
import { Palco } from "@/painel/ui/dinheiro/onboarding/visual";
import { CampoBusca } from "@/painel/ui/dinheiro/busca/campo-busca";
import { LinhaEncontrada } from "@/painel/ui/dinheiro/busca/linha-encontrada";
import { CabecalhoPagina } from "@/painel/ui/dinheiro/pagina";
import { buscarLancamentos, type Encontrado } from "@/painel/dinheiro/dados/busca";
import { listarCartoes, listarCategorias } from "@/painel/dinheiro/dados/leitura";
import { exigirUsuario } from "@/painel/dinheiro/dados/sessao";
import { mesLongo } from "@/painel/dinheiro/lib/formato";
import { INICIO_APP } from "@/painel/dinheiro/lib/rotas";

export const metadata: Metadata = { title: "Buscar" };

/**
 * Busca (S3): achar um lançamento sem lembrar o mês. Pela descrição (qualquer pedaço, sem acento), pelo valor ou pela
 * categoria, em
 * compras, parceladas, receitas, recebimentos PJ e no que se repete. Resultados por mês, do mais recente ao mais antigo.
 * Entra pelo "Buscar" das Últimas despesas do Início e pela tecla /.
 */
export default async function PaginaBuscar({ searchParams }: PageProps<"/painel/dinheiro/buscar">) {
  const usuario = await exigirUsuario();
  const params = await searchParams;
  const consulta = (typeof params.q === "string" ? params.q : "").slice(0, 80);
  const [busca, cartoes, categorias] = await Promise.all([buscarLancamentos(usuario.id, consulta), listarCartoes(usuario.id), listarCategorias(usuario.id)]);
  const resultados = busca.itens;
  const nomes = Object.fromEntries(cartoes.map((c) => [c.id, c.nome]));
  const nomesCategorias = Object.fromEntries(categorias.map((c) => [c.id, c.nome]));
  const porMes = new Map<string, Encontrado[]>();
  for (const r of resultados) porMes.set(r.mes, [...(porMes.get(r.mes) ?? []), r]);
  const buscou = consulta.trim().length >= 2;

  return (
    <>
      <CabecalhoPagina titulo="Buscar" subtitulo="Ache um lançamento sem lembrar o mês." voltar={INICIO_APP} />
      <div className="max-w-3xl space-y-6 px-4 pb-10 md:px-8">
        {/* No computador, o campo fica na barra lateral; no celular, aqui. Os dois buscam enquanto a pessoa digita. */}
        <div>
          <CampoBusca lugar="pagina" />
        </div>

        {!buscou ? (
          <p className="text-grafite">
            Escreva parte da descrição, o valor ou o nome de uma categoria. A lista aparece enquanto você digita;
            acentos e maiúsculas não importam.
          </p>
        ) : resultados.length ? (
          <>
            <p role="status" className="text-sm text-grafite">
              {resultados.length === 1 ? "1 lançamento" : `${resultados.length} lançamentos`} com “{consulta.trim()}”
              {busca.categorias.length ? `, na descrição ou na categoria ${juntar(busca.categorias)}` : ""}
              {resultados.length >= 60 ? ". Mostrando os 60 mais recentes; escreva mais para afinar." : "."}
            </p>
            {[...porMes.entries()].map(([mes, itens]) => (
              <section key={mes} aria-labelledby={`mes-${mes}`}>
                <h2 id={`mes-${mes}`} className="mb-2 px-1 text-[0.6875rem] font-semibold tracking-[0.08em] text-cinza uppercase">
                  {mesLongo(mes)}
                </h2>
                <ul className="superficie divide-y divide-linha px-4">
                  {itens.map((e) => (
                    <LinhaEncontrada key={e.chave} item={e} cartoes={nomes} categorias={nomesCategorias} />
                  ))}
                </ul>
              </section>
            ))}
          </>
        ) : (
          <div className="flex flex-col items-center gap-5 pt-4 text-center">
            <Palco src="/ilustracoes/ob-lupa.webp" tamanho={180} />
            <p role="status" className="max-w-xs text-grafite">
              Nada com “{consulta.trim()}”. Tente outra palavra, um pedaço dela, o valor ou uma categoria.
            </p>
          </div>
        )}
      </div>
    </>
  );
}

/** "Mercado", "Mercado e Feira", "Casa, Mercado e Feira". */
function juntar(nomes: string[]): string {
  return nomes.length > 1 ? `${nomes.slice(0, -1).join(", ")} e ${nomes.at(-1)}` : nomes[0];
}
