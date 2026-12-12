import type { Metadata } from "next";
import Link from "next/link";
import Icon from "@/painel/ui/Icon";
import { CabecalhoPagina } from "@/painel/ui/dinheiro/pagina";
import { requireUser } from "@/painel/auth";
import type { Guia } from "@/painel/guia/conteudo";
import { LICOES } from "@/painel/guia/licoes";

export const metadata: Metadata = { title: "Aprender" };

/** Aprender (12/12/2026): as lições curtas, na ordem em que fazem sentido, com as já lidas marcadas. */
export default async function PaginaAprender() {
  const { user } = await requireUser();
  const lidas = ((user as { guia?: Guia | null }).guia?.licoes ?? {}) as Record<string, string>;
  const quantas = LICOES.filter((l) => lidas[l.id]).length;
  return (
    <>
      <CabecalhoPagina
        titulo="Aprender"
        subtitulo={`Dinheiro de quem vive do próprio trabalho, em lições de poucos minutos. ${quantas ? `${quantas} de ${LICOES.length} lidas.` : "Comece pela primeira."}`}
      />
      <ol className="grid gap-4 px-5 pb-12 md:grid-cols-2 md:px-8">
        {LICOES.map((l, n) => (
          <li key={l.id}>
            <Link href={`/painel/dinheiro/aprender/${l.id}`} className="superficie group flex h-full gap-4 p-5 transition-colors hover:bg-nevoa">
              <span className="flex size-11 flex-none items-center justify-center rounded-[12px] bg-nevoa group-hover:bg-papel">
                <Icon name={l.icone} className="size-5" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="text-[0.75rem] font-medium uppercase tracking-[0.06em] text-cinza">
                  Lição {n + 1} · {l.minutos} min{lidas[l.id] ? " · lida" : ""}
                </span>
                <span className="titulo mt-1 block text-[1.5rem] leading-tight">{l.titulo}</span>
                <span className="mt-1 block text-sm text-cinza">{l.resumo}</span>
              </span>
              {lidas[l.id] ? <Icon name="check" className="size-5 flex-none text-pago" /> : null}
            </Link>
          </li>
        ))}
      </ol>
    </>
  );
}
