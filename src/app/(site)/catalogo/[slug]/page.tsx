import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import CardProduto, { PontosEstoque } from "@/components/CardProduto";
import GaleriaProduto from "@/components/GaleriaProduto";
import PaginaInterna from "@/components/PaginaInterna";
import Container from "@/components/ui/Container";
import { getProduto, getSlugsDosProdutos, getVitrine } from "@/lib/cms";
import { botaoDaSituacao, rotuloDaSituacao, whatsappPeca, type MadeiraVitrine } from "@/lib/loja";

type Props = { params: Promise<{ slug: string }> };

// As peças no ar viram páginas no build; uma peça nova é gerada na primeira visita e fica guardada. Salvar no
// painel refaz todas (src/collections/hooks.ts).
export async function generateStaticParams() {
  return (await getSlugsDosProdutos()).map((slug) => ({ slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const produto = await getProduto((await params).slug);
  if (!produto) return { title: "Peça não encontrada · Atêlie Delazari" };
  const descricao = produto.descricao || `${produto.nome}, ${produto.chamada.toLowerCase()}. Feita à mão no Atêlie Delazari.`;
  return {
    title: `${produto.nome} · Atêlie Delazari`,
    description: descricao.slice(0, 160),
    openGraph: { title: produto.nome, description: descricao.slice(0, 160), images: produto.foto ? [{ url: produto.foto }] : undefined },
  };
}

function Amostra({ madeira }: { madeira: MadeiraVitrine }) {
  return (
    <span className="inline-flex items-center gap-2">
      <span aria-hidden className="size-3.5 shrink-0 rounded-full border border-black/10" style={{ background: madeira.tom ?? "#c8925a" }} />
      {madeira.nome}
    </span>
  );
}

export default async function ProdutoPage({ params }: Props) {
  const { slug } = await params;
  const [produto, { loja, catalogo, categorias }] = await Promise.all([getProduto(slug), getVitrine()]);
  if (!produto) notFound();

  const categoria = categorias.find((c) => c.slug === produto.categoria);
  // Mais peças: as da mesma categoria; com menos de duas, outras peças do catálogo.
  const outras = catalogo.filter((p) => p.id !== produto.id);
  const mesmas = outras.filter((p) => p.categoria === produto.categoria);
  const daCategoria = Boolean(categoria) && mesmas.length >= 2;
  const relacionadas = (daCategoria ? mesmas : outras).slice(0, 4);

  const detalhes: { rotulo: string; valor: React.ReactNode }[] = [];
  if (produto.madeiraDaFoto) detalhes.push({ rotulo: "Madeira", valor: <Amostra madeira={produto.madeiraDaFoto} /> });
  if (produto.outrasMadeiras.length)
    detalhes.push({
      rotulo: "Também faço em",
      valor: (
        <span className="flex flex-wrap gap-x-4 gap-y-1">
          {produto.outrasMadeiras.map((m) => (
            <Amostra key={m.id} madeira={m} />
          ))}
        </span>
      ),
    });
  if (produto.acabamento) detalhes.push({ rotulo: "Acabamento", valor: produto.acabamento });
  for (const m of produto.medidas) detalhes.push(m);

  return (
    <PaginaInterna loja={loja}>
      <Container className="flex flex-col gap-16 pt-8 pb-20 md:gap-24 md:pt-12 md:pb-28">
        <div className="flex flex-col gap-6 md:gap-10">
          <nav aria-label="Caminho" className="flex flex-wrap items-center gap-2 font-condensed-light text-base tracking-[1px] text-black/50 md:text-lg">
            <Link href="/catalogo" className="hover:text-black">
              CATÁLOGO
            </Link>
            {categoria ? (
              <>
                <span aria-hidden>/</span>
                <Link href={`/catalogo?categoria=${categoria.slug}`} className="hover:text-black">
                  {categoria.nome.toUpperCase()}
                </Link>
              </>
            ) : null}
            <span aria-hidden>/</span>
            <span className="text-black">{produto.nome.toUpperCase()}</span>
          </nav>

          <div className="grid gap-10 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] lg:gap-16">
            {/* No desktop a foto fica parada enquanto o texto rola. */}
            <div className="lg:sticky lg:top-32 lg:self-start">
              <GaleriaProduto fotos={produto.fotos} nome={produto.nome} />
            </div>

            <div className="flex flex-col gap-8 lg:pt-4">
              <div className="flex flex-col gap-4">
                <div className="flex items-center gap-3">
                  <PontosEstoque situacao={produto.situacao} />
                  <span className="font-condensed-light text-lg tracking-[1px] text-black/60">
                    {rotuloDaSituacao(produto.situacao).toUpperCase()}
                    {produto.prazo ? ` · PRONTA EM ${produto.prazo.toUpperCase()}` : ""}
                  </span>
                </div>
                <h1 className="font-condensed text-[clamp(2.5rem,5vw,4.5rem)] uppercase leading-[0.95] text-black">{produto.nome}</h1>
                <p className="font-condensed-light text-xl text-black/40 md:text-2xl">{produto.chamada}</p>
              </div>

              <div className="flex flex-col gap-4">
                <div className="flex items-baseline gap-3">
                  <p className="font-condensed text-[40px] leading-none text-black md:text-5xl">{produto.preco}</p>
                  {produto.precoCheio ? <p className="font-condensed-light text-2xl text-black/40 line-through">{produto.precoCheio}</p> : null}
                </div>
                <a
                  href={whatsappPeca(loja, produto)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn flex items-center justify-center rounded-full bg-black px-6 py-3.5 font-condensed text-xl text-white hover:opacity-80"
                >
                  {botaoDaSituacao(produto.situacao)}
                </a>
                <p className="font-condensed-light text-base text-black/50">
                  O pedido é pelo WhatsApp: a gente confirma a peça, o prazo e o frete com você.
                </p>
              </div>

              {detalhes.length ? (
                <dl className="flex flex-col border-t border-black/10">
                  {detalhes.map((d) => (
                    <div key={d.rotulo} className="grid grid-cols-[minmax(0,140px)_1fr] gap-4 border-b border-black/10 py-3 font-condensed-light text-lg">
                      <dt className="tracking-[1px] text-black/50">{d.rotulo.toUpperCase()}</dt>
                      <dd className="text-black">{d.valor}</dd>
                    </div>
                  ))}
                </dl>
              ) : null}

              {produto.descricao ? (
                <div className="flex flex-col gap-2">
                  <h2 className="font-condensed text-xl uppercase text-black">Sobre a peça</h2>
                  <p className="whitespace-pre-line font-condensed-light text-lg leading-relaxed text-black/70">{produto.descricao}</p>
                </div>
              ) : null}
              {produto.cuidados ? (
                <div className="flex flex-col gap-2">
                  <h2 className="font-condensed text-xl uppercase text-black">Cuidados</h2>
                  <p className="whitespace-pre-line font-condensed-light text-lg leading-relaxed text-black/70">{produto.cuidados}</p>
                </div>
              ) : null}
            </div>
          </div>
        </div>

        {relacionadas.length ? (
          <section className="flex flex-col gap-8 md:gap-12">
            <div className="flex w-full flex-wrap items-center gap-4 md:gap-8">
              <img src="/images/catalogo-line.svg" alt="" className="h-0.5 w-8 shrink-0 md:w-[59px]" />
              <h2 className="font-condensed-light text-[clamp(2rem,4.4vw,4rem)] uppercase leading-none tracking-[-2px] text-black">
                {daCategoria && categoria ? `MAIS ${categoria.nome}` : "OUTRAS PEÇAS"}
              </h2>
              <Link
                href={daCategoria && categoria ? `/catalogo?categoria=${categoria.slug}` : "/catalogo"}
                className="ml-auto font-condensed-light text-lg tracking-[1px] text-black underline underline-offset-4 hover:opacity-60"
              >
                VER TODAS
              </Link>
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 md:gap-6 lg:grid-cols-4 lg:gap-8">
              {relacionadas.map((p) => (
                <CardProduto key={p.id} produto={p} loja={loja} />
              ))}
            </div>
          </section>
        ) : null}
      </Container>
    </PaginaInterna>
  );
}
