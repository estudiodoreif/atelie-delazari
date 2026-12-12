import type { Metadata } from "next";
import { redes } from "@/components/Rodape";
import { getVitrine } from "@/lib/cms";
import { imagemDoBotao } from "@/lib/links";
import { getPaginaDeLinks } from "@/lib/links-cms";

export const metadata: Metadata = {
  title: "Atêlie Delazari · links",
  description: "Peças únicas, feitas a mão em madeira nobre.",
};

/**
 * A página de links (12/12/2026), para a bio do Instagram: no lugar do Linktree, no próprio site e na marca.
 * Tudo vem do painel (Loja > Página de links); salvar lá refaz esta página (hooks.ts).
 */
export default async function PaginaDeLinks() {
  const [pagina, { loja }] = await Promise.all([getPaginaDeLinks(), getVitrine()]);
  const icones = redes(loja).filter(
    (r) => (r.nome === "Instagram" && pagina.mostrarInstagram) || (r.nome === "WhatsApp" && pagina.mostrarWhatsapp) || (r.nome === "Facebook" && pagina.mostrarFacebook),
  );
  const botoes = pagina.botoes.filter((b) => b.ativo && b.titulo && b.url);
  const externo = (url: string) => /^https?:\/\//.test(url);

  return (
    <main className="flex min-h-svh w-full justify-center bg-[#f7f6f4] px-5 pb-16 pt-14 text-black">
      <div className="flex w-full max-w-[440px] flex-col items-center">
        <div className="flex size-24 items-center justify-center overflow-hidden rounded-full bg-white ring-1 ring-black/10">
          {pagina.fotoUrl ? (
            <img src={pagina.fotoUrl} alt={pagina.nome} className="size-full object-cover" />
          ) : (
            <img src="/images/logo-mark.svg" alt={pagina.nome} className="size-12" />
          )}
        </div>
        <h1 className="mt-5 text-center font-condensed text-[28px] uppercase leading-none tracking-[2px]">{pagina.nome}</h1>
        {pagina.frase ? <p className="mt-3 max-w-[320px] text-center font-condensed-light text-lg leading-snug tracking-[0.5px] text-black/70">{pagina.frase}</p> : null}

        {icones.length ? (
          <div className="mt-5 flex items-center gap-3">
            {icones.map(({ nome, href, icone }) => (
              <a
                key={nome}
                href={href}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={nome}
                className="flex size-9 items-center justify-center rounded-full bg-black transition-opacity hover:opacity-70"
              >
                <svg width="22" height="22" viewBox="0 0 20 20" fill="white" aria-hidden>
                  {icone}
                </svg>
              </a>
            ))}
          </div>
        ) : null}

        <nav aria-label="Links" className="mt-9 flex w-full flex-col gap-3">
          {botoes.map((b, i) => {
            const imagem = imagemDoBotao(b);
            const alvo = externo(b.url) ? { target: "_blank", rel: "noopener noreferrer" } : {};
            return imagem ? (
              <a key={i} href={b.url} {...alvo} className="group relative block aspect-[16/10] w-full overflow-hidden rounded-[18px] bg-black">
                <img src={imagem} alt="" className="size-full object-cover transition-transform duration-500 group-hover:scale-[1.03]" />
                <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/70 to-transparent px-5 pb-4 pt-12 text-center font-condensed text-xl uppercase tracking-[2px] text-white">
                  {b.titulo}
                </span>
              </a>
            ) : (
              <a
                key={i}
                href={b.url}
                {...alvo}
                className="flex min-h-14 w-full items-center justify-center rounded-full border border-black bg-white px-6 py-3 text-center font-condensed text-lg uppercase tracking-[2px] transition-colors hover:bg-black hover:text-white"
              >
                {b.titulo}
              </a>
            );
          })}
        </nav>

        <a href="/" className="mt-12 opacity-80 transition-opacity hover:opacity-100" aria-label="Atêlie Delazari, o site">
          <img src="/images/logo-horizontal.svg" alt="Atêlie Delazari" className="h-7" />
        </a>
      </div>
    </main>
  );
}
