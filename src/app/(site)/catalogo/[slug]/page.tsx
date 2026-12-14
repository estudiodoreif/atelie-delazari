import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import BarraPedido from "@/components/BarraPedido";
import { CardCatalogo, PontosEstoque } from "@/components/CardProduto";
import GaleriaProduto from "@/components/GaleriaProduto";
import PaginaInterna from "@/components/PaginaInterna";
import Container from "@/components/ui/Container";
import { getProduto, getSlugsDosProdutos, getVitrine } from "@/lib/cms";
import { botaoDaSituacao, rotuloDaSituacao, whatsappDuvida, whatsappPeca, type MadeiraVitrine } from "@/lib/loja";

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

/** Uma seção da peça que abre e fecha (details nativo: funciona sem JavaScript e com leitor de tela). */
function Secao({ titulo, aberta = false, children }: { titulo: string; aberta?: boolean; children: ReactNode }) {
  return (
    <details open={aberta} className="group/secao border-b border-black/10">
      <summary className="flex cursor-pointer list-none items-center justify-between gap-4 py-5 font-condensed text-lg tracking-[1px] text-black [&::-webkit-details-marker]:hidden">
        {titulo}
        <span aria-hidden className="relative size-3.5 shrink-0">
          <span className="absolute top-1/2 left-0 h-px w-full bg-black" />
          <span className="absolute top-0 left-1/2 h-full w-px bg-black transition-transform duration-300 group-open/secao:scale-y-0" />
        </span>
      </summary>
      <div className="pb-6 font-condensed-light text-lg leading-relaxed text-black/70">{children}</div>
    </details>
  );
}

const PASSOS = [
  { titulo: "Chame no WhatsApp", texto: "O botão já leva o nome da peça. Conte se tem alguma ideia de medida ou madeira." },
  { titulo: "Combine os detalhes", texto: "O ateliê confirma a peça, o prazo, o frete e a forma de pagamento com você." },
  { titulo: "Receba em casa", texto: "A peça sai daqui feita à mão, com o acabamento conferido e bem embalada." },
];

export default async function ProdutoPage({ params }: Props) {
  const { slug } = await params;
  const [produto, { loja, catalogo, categorias, depoimentos }] = await Promise.all([getProduto(slug), getVitrine()]);
  if (!produto) notFound();

  const categoria = categorias.find((c) => c.slug === produto.categoria);
  // Mais peças: as da mesma categoria; com menos de duas, outras peças do catálogo.
  const outras = catalogo.filter((p) => p.id !== produto.id);
  const mesmas = outras.filter((p) => p.categoria === produto.categoria);
  const daCategoria = Boolean(categoria) && mesmas.length >= 2;
  const relacionadas = (daCategoria ? mesmas : outras).slice(0, 4);

  const detalhes: { rotulo: string; valor: ReactNode }[] = [];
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
  if (produto.tecnica) detalhes.push({ rotulo: "Técnica", valor: produto.tecnica });
  if (produto.acabamento) detalhes.push({ rotulo: "Acabamento", valor: produto.acabamento });
  for (const m of produto.medidas) detalhes.push(m);
  if (categoria) detalhes.push({ rotulo: "Categoria", valor: categoria.nome });

  const pedido = whatsappPeca(loja, produto);
  const botao = botaoDaSituacao(produto.situacao);
  const prazo =
    produto.situacao === "pronta"
      ? "Pronta para enviar"
      : produto.situacao === "encomenda"
        ? produto.prazo
          ? `Feita sob encomenda em até ${produto.prazo}`
          : "Feita sob encomenda"
        : "Esgotada no momento: peça para ser avisado";
  const garantias = [
    { titulo: "Feita à mão", texto: "Cada peça é única: os veios e o tom mudam de uma para outra." },
    { titulo: "Pedido pelo WhatsApp", texto: "Sem cadastro e sem carrinho: você fala direto com o ateliê." },
    { titulo: produto.situacao === "encomenda" ? "Sob encomenda" : rotuloDaSituacao(produto.situacao), texto: prazo },
  ];

  return (
    <PaginaInterna loja={loja}>
      <Container className="flex flex-col gap-20 pt-6 pb-24 md:gap-28 md:pt-10 md:pb-32">
        <div className="flex flex-col gap-6 md:gap-8">
          <nav aria-label="Caminho" className="flex flex-wrap items-center gap-2 font-condensed-light text-base tracking-[1px] text-black/50">
            <Link href="/" className="hover:text-black">
              INÍCIO
            </Link>
            <span aria-hidden>/</span>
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
          </nav>

          <div className="grid gap-10 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] lg:gap-16 xl:gap-24">
            {/* No desktop a foto fica parada enquanto o texto rola. */}
            <div className="lg:sticky lg:top-28 lg:self-start">
              <GaleriaProduto fotos={produto.fotos} nome={produto.nome} />
            </div>

            <div className="flex flex-col gap-8">
              <div className="flex flex-col gap-4">
                <div className="flex items-center gap-3">
                  <PontosEstoque situacao={produto.situacao} />
                  <span className="font-condensed-light text-base tracking-[1px] text-black/60">{rotuloDaSituacao(produto.situacao).toUpperCase()}</span>
                </div>
                <h1 className="font-condensed text-[clamp(2.5rem,5vw,4.5rem)] uppercase leading-[0.95] text-black">{produto.nome}</h1>
                <p className="font-condensed-light text-xl tracking-[1px] text-black/40">{produto.chamada}</p>
              </div>

              <div className="flex items-baseline gap-3">
                <p className="font-condensed text-[40px] leading-none text-black md:text-5xl">{produto.preco}</p>
                {produto.precoCheio ? <p className="font-condensed-light text-2xl text-black/40 line-through">{produto.precoCheio}</p> : null}
              </div>

              <div id="pedir" className="flex flex-col gap-3">
                <a href={pedido} target="_blank" rel="noopener noreferrer" className="btn flex items-center justify-center gap-3 rounded-full bg-black px-6 py-4 font-condensed text-xl text-white hover:opacity-80">
                  {botao}
                </a>
                <a
                  href={whatsappDuvida(loja, produto.nome)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn flex items-center justify-center rounded-full border border-black px-6 py-3.5 font-condensed text-lg text-black hover:bg-black hover:text-white"
                >
                  TIRAR UMA DÚVIDA
                </a>
              </div>

              <ul className="flex flex-col gap-3 rounded-xl bg-[#f3f3f1] p-5">
                {garantias.map((g) => (
                  <li key={g.titulo} className="flex gap-3 font-condensed-light text-base leading-snug text-black/60">
                    <span aria-hidden className="mt-2 size-1.5 shrink-0 rounded-full bg-black" />
                    <span>
                      <span className="font-condensed uppercase text-black">{g.titulo}.</span> {g.texto}
                    </span>
                  </li>
                ))}
              </ul>

              <div className="flex flex-col border-t border-black/10">
                {produto.descricao ? (
                  <Secao titulo="DESCRIÇÃO" aberta>
                    <p className="whitespace-pre-line">{produto.descricao}</p>
                  </Secao>
                ) : null}
                {detalhes.length ? (
                  <Secao titulo="DETALHES DA PEÇA" aberta={!produto.descricao}>
                    <dl className="flex flex-col">
                      {detalhes.map((d) => (
                        <div key={d.rotulo} className="grid grid-cols-[minmax(0,140px)_1fr] gap-4 border-b border-black/5 py-2.5 last:border-0">
                          <dt className="tracking-[1px] text-black/45">{d.rotulo.toUpperCase()}</dt>
                          <dd className="text-black">{d.valor}</dd>
                        </div>
                      ))}
                    </dl>
                  </Secao>
                ) : null}
                {produto.cuidados ? (
                  <Secao titulo="CUIDADOS">
                    <p className="whitespace-pre-line">{produto.cuidados}</p>
                  </Secao>
                ) : null}
                {produto.sobreMadeira ? (
                  <Secao titulo={`SOBRE A MADEIRA ${produto.sobreMadeira.nome.toUpperCase()}`}>
                    <p className="whitespace-pre-line">{produto.sobreMadeira.texto}</p>
                  </Secao>
                ) : null}
                <Secao titulo="COMO FUNCIONA O PEDIDO">
                  <ol className="flex flex-col gap-4">
                    {PASSOS.map((p, i) => (
                      <li key={p.titulo} className="flex gap-4">
                        <span className="font-condensed text-lg text-black">{String(i + 1).padStart(2, "0")}</span>
                        <span>
                          <span className="block font-condensed text-lg uppercase text-black">{p.titulo}</span>
                          {p.texto}
                        </span>
                      </li>
                    ))}
                  </ol>
                </Secao>
              </div>
            </div>
          </div>
        </div>

        {depoimentos.length ? (
          <section className="flex flex-col gap-8 md:gap-12">
            <div className="flex items-center gap-4 md:gap-8">
              <img src="/images/catalogo-line.svg" alt="" className="h-0.5 w-8 shrink-0 md:w-[59px]" />
              <h2 className="font-condensed-light text-[clamp(2rem,4.4vw,4rem)] uppercase leading-none tracking-[-2px] text-black">
                QUEM JÁ TEM UMA PEÇA
              </h2>
            </div>
            <div className="-mx-6 flex snap-x scroll-px-6 gap-4 overflow-x-auto px-6 md:mx-0 md:grid md:grid-cols-3 md:gap-6 md:px-0 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              {depoimentos.slice(0, 3).map((d) => (
                <figure key={d.id} className="flex w-[85%] shrink-0 snap-start flex-col justify-between gap-6 rounded-xl bg-[#f3f3f1] p-6 md:w-auto md:p-8">
                  <blockquote className="font-condensed-light text-xl leading-snug text-black">“{d.texto}”</blockquote>
                  <figcaption className="flex items-center justify-between font-condensed text-base uppercase text-black">
                    {d.nome}
                    <span aria-label={`${d.estrelas} de 5 estrelas`} className="tracking-[2px]">
                      {"★".repeat(d.estrelas)}
                      <span className="text-black/20">{"★".repeat(Math.max(0, 5 - d.estrelas))}</span>
                    </span>
                  </figcaption>
                </figure>
              ))}
            </div>
          </section>
        ) : null}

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
            <div className="-mx-6 flex snap-x scroll-px-6 gap-3 overflow-x-auto px-6 md:mx-0 md:grid md:grid-cols-4 md:gap-6 md:px-0 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              {relacionadas.map((p) => (
                <CardCatalogo key={p.id} produto={p} className="w-[62%] shrink-0 snap-start sm:w-[40%] md:w-auto" />
              ))}
            </div>
          </section>
        ) : null}
      </Container>
      <BarraPedido alvo="pedir" nome={produto.nome} preco={produto.preco} botao={botao} href={pedido} />
    </PaginaInterna>
  );
}
