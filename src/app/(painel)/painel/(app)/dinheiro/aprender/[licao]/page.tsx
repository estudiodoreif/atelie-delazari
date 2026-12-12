import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import Icon from "@/painel/ui/Icon";
import { CabecalhoPagina } from "@/painel/ui/dinheiro/pagina";
import MarcarLida from "@/painel/guia/MarcarLida";
import { LICOES, licaoDe } from "@/painel/guia/licoes";

export async function generateMetadata({ params }: { params: Promise<{ licao: string }> }): Promise<Metadata> {
  const l = licaoDe((await params).licao);
  return { title: l ? l.titulo : "Aprender" };
}

/** Uma lição: o texto em blocos curtos, a ação no painel e o caminho para a próxima. */
export default async function PaginaLicao({ params }: { params: Promise<{ licao: string }> }) {
  const { licao } = await params;
  const l = licaoDe(licao);
  if (!l) notFound();
  const n = LICOES.indexOf(l);
  const proxima = LICOES[n + 1];
  return (
    <>
      <MarcarLida id={l.id} />
      <CabecalhoPagina voltar="/painel/dinheiro/aprender" titulo={l.titulo} subtitulo={`Lição ${n + 1} de ${LICOES.length} · ${l.minutos} minutos`} />
      <article className="mx-5 mb-12 max-w-[680px] md:mx-8">
        <p className="text-[1.125rem] leading-relaxed">{l.resumo}</p>
        {l.secoes.map((s, i) => (
          <section key={i} className="mt-7">
            {s.titulo ? <h2 className="titulo text-[1.5rem]">{s.titulo}</h2> : null}
            {s.paragrafos.map((p) => (
              <p key={p.slice(0, 40)} className="mt-3 text-[1rem] leading-relaxed text-grafite">
                {p}
              </p>
            ))}
            {s.lista ? (
              <ul className="mt-3 space-y-2">
                {s.lista.map((item) => (
                  <li key={item.slice(0, 40)} className="flex gap-2.5 text-[1rem] leading-relaxed text-grafite">
                    <span aria-hidden className="mt-2.5 size-1.5 flex-none rounded-full bg-tinta" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            ) : null}
          </section>
        ))}
        <div className="superficie mt-9 flex flex-wrap items-center gap-3 p-5">
          <span className="min-w-0 flex-1 text-sm text-cinza">Para fazer agora</span>
          <Link href={l.acao.href} className="inline-flex min-h-10 items-center gap-1.5 rounded-[10px] bg-tinta px-4 text-sm font-semibold text-papel hover:opacity-85">
            {l.acao.rotulo}
            <Icon name="arrow_forward" className="size-4" />
          </Link>
        </div>
        <nav className="mt-6 flex items-center justify-between text-sm">
          <Link href="/painel/dinheiro/aprender" className="underline underline-offset-4">
            Todas as lições
          </Link>
          {proxima ? (
            <Link href={`/painel/dinheiro/aprender/${proxima.id}`} className="font-medium underline underline-offset-4">
              Próxima: {proxima.titulo}
            </Link>
          ) : null}
        </nav>
      </article>
    </>
  );
}
