import Container from "./ui/Container";
import { whatsappLink, type LojaVitrine } from "@/lib/loja";

/**
 * No Figma as redes são 4 círculos pretos vazios (placeholder). Mantive o
 * círculo de 32px e o espaçamento originais, com o ícone em branco dentro
 * para que sejam links de verdade.
 */
export const redes = (loja: LojaVitrine) => [
  {
    nome: "Instagram",
    href: loja.instagram,
    icone: (
      <path d="M8 3.2h4c1.7 0 3.1 1.4 3.1 3.1v4c0 1.7-1.4 3.1-3.1 3.1H8c-1.7 0-3.1-1.4-3.1-3.1v-4C4.9 4.6 6.3 3.2 8 3.2Zm0 1.4c-.9 0-1.7.8-1.7 1.7v4c0 .9.8 1.7 1.7 1.7h4c.9 0 1.7-.8 1.7-1.7v-4c0-.9-.8-1.7-1.7-1.7H8Zm2 1.9a2.2 2.2 0 1 1 0 4.4 2.2 2.2 0 0 1 0-4.4Zm0 1.3a.9.9 0 1 0 0 1.8.9.9 0 0 0 0-1.8Zm2.5-1.8a.6.6 0 1 1 0 1.2.6.6 0 0 1 0-1.2Z" />
    ),
  },
  {
    nome: "WhatsApp",
    href: whatsappLink(loja),
    icone: (
      <path d="M10 4a6 6 0 0 0-5.1 9.1L4.2 16l3-.8A6 6 0 1 0 10 4Zm0 1.4a4.6 4.6 0 1 1-2.4 8.5l-.2-.1-1.5.4.4-1.4-.1-.2A4.6 4.6 0 0 1 10 5.4Zm-2 2.2c-.1 0-.3 0-.4.2-.2.2-.5.5-.5 1.1s.5 1.3.5 1.4c.1.1 1 1.6 2.5 2.2 1.2.5 1.4.4 1.7.4.3 0 .9-.4 1-.7.1-.4.1-.7.1-.7l-.3-.2s-.8-.4-.9-.5c-.1 0-.2-.1-.3.1l-.4.5c-.1.1-.2.1-.3.1-.1-.1-.6-.3-1.2-.8-.4-.4-.7-.9-.8-1 0-.2 0-.2.1-.3l.2-.3.2-.3v-.3s-.4-1-.6-1.3c-.1-.2-.2-.2-.3-.2H8Z" />
    ),
  },
  {
    nome: "Facebook",
    href: loja.facebook,
    icone: (
      <path d="M11.4 10.3h1.5l.3-1.9h-1.8V7.2c0-.5.2-1 1-1h.9V4.6c-.2 0-.7-.1-1.4-.1-1.4 0-2.4.9-2.4 2.5v1.4H7.8v1.9h1.7v4.7h1.9v-4.7Z" />
    ),
  },
  {
    nome: "E-mail",
    href: `mailto:${loja.email}`,
    icone: (
      <path d="M4.8 5.6h10.4c.5 0 .9.4.9.9v7c0 .5-.4.9-.9.9H4.8a.9.9 0 0 1-.9-.9v-7c0-.5.4-.9.9-.9Zm.4 1.7v6.2h9.6V7.3L10 10.6 5.2 7.3Zm.5-.4L10 8.9l4.3-2Z" />
    ),
  },
].filter((rede) => rede.href !== "" && rede.href !== "mailto:");

export default function Rodape({ loja }: { loja: LojaVitrine }) {
  return (
    <footer id="contato" className="w-full overflow-hidden bg-white">
      <Container className="flex flex-col items-center gap-10 pt-20 md:gap-14 md:pt-28 lg:gap-16 lg:pt-32">
        <div
          data-anim="grupo"
          className="flex w-full flex-col items-center justify-center gap-8 md:gap-10 lg:gap-12"
        >
          <h2 className="text-center font-condensed text-2xl tracking-[2px] text-black md:text-[32px]">
            FALE CONOSCO
          </h2>

          <div className="flex flex-col items-center gap-1 text-center font-condensed-light text-xl tracking-[2px] text-black md:text-[32px]">
            <a
              href={`mailto:${loja.email}`}
              className="transition-opacity hover:opacity-50"
            >
              {loja.email}
            </a>
            <a
              href={whatsappLink(loja)}
              target="_blank"
              rel="noopener noreferrer"
              className="transition-opacity hover:opacity-50"
            >
              {loja.telefone}
            </a>
          </div>

          <div className="flex items-center gap-3">
            {redes(loja).map(({ nome, href, icone }) => (
              <a
                key={nome}
                href={href}
                target={href.startsWith("http") ? "_blank" : undefined}
                rel={href.startsWith("http") ? "noopener noreferrer" : undefined}
                aria-label={nome}
                className="flex size-8 items-center justify-center rounded-full bg-black transition-opacity hover:opacity-70"
              >
                <svg
                  width="20"
                  height="20"
                  viewBox="0 0 20 20"
                  fill="white"
                  aria-hidden
                >
                  {icone}
                </svg>
              </a>
            ))}
          </div>
        </div>

        {/* Wordmark encostado na base, como no protótipo. */}
        <div data-anim="titulo" className="aspect-[1002/218.314] w-full">
          <img
            src="/images/hero-wordmark.svg"
            alt="Delazari"
            loading="lazy"
            className="h-full w-full"
          />
        </div>
      </Container>
    </footer>
  );
}
