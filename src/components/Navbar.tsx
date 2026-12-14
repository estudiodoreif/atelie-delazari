"use client";

import { useEffect, useRef, useState } from "react";
import Container from "./ui/Container";
import { whatsappLink, type LojaVitrine } from "@/lib/loja";

type Item = { label: string; href: string };

// Catálogo (14/12/2026): "CATÁLOGO" abre a página do catálogo; o resto são seções da home (fora dela, o
// endereço ganha "/" na frente; veja `endereco`). O contato é o rodapé, que toda página tem.
const LEFT_LINKS: Item[] = [
  { label: "PRODUTOS", href: "#categorias" },
  { label: "CATÁLOGO", href: "/catalogo" },
  { label: "DESTAQUES", href: "#destaques" },
];

const RIGHT_LINKS: Item[] = [
  { label: "SOBRE", href: "#sobre" },
  { label: "GALERIA", href: "#galeria" },
  { label: "CONTATO", href: "#contato" },
];

/** Lista principal do menu mobile — plana, sem submenus. */
const MENU: Item[] = [
  { label: "PRODUTOS", href: "#categorias" },
  { label: "DESTAQUES", href: "#destaques" },
  { label: "CATÁLOGO", href: "/catalogo" },
  { label: "MONTE SEU KIT", href: "#kit" },
  { label: "GALERIA", href: "#galeria" },
  { label: "SOBRE", href: "#sobre" },
];

/** Bloco de contato, no rodapé do menu: o que estiver preenchido na Loja. */
const social = (loja: LojaVitrine): Item[] =>
  [
    { label: "Instagram", href: loja.instagram },
    { label: "WhatsApp", href: whatsappLink(loja) },
    { label: "Facebook", href: loja.facebook },
    { label: "E-mail", href: loja.email ? `mailto:${loja.email}` : "" },
  ].filter((item) => item.href);

const linkDesktop =
  "link-nav shrink-0 font-condensed-light text-2xl tracking-[2px] text-black";

export default function Navbar({ loja, naHome = true }: { loja: LojaVitrine; naHome?: boolean }) {
  const endereco = (href: string) => (naHome || !href.startsWith("#") || href === "#contato" ? href : `/${href}`);
  const [open, setOpen] = useState(false);
  const cabecalhoRef = useRef<HTMLElement>(null);

  // Trava o scroll do body enquanto o menu mobile está aberto.
  useEffect(() => {
    document.body.style.overflow = open ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [open]);

  // Com o menu aberto a navbar precisa estar à vista, mesmo que o último
  // gesto de scroll tenha sido para baixo (quem esconde é o Motion.tsx).
  useEffect(() => {
    if (open) cabecalhoRef.current?.removeAttribute("data-oculta");
  }, [open]);

  const fechar = () => setOpen(false);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <>
      <header
        ref={cabecalhoRef}
        data-navbar
        data-menu={open ? "aberto" : undefined}
        className="sticky top-0 z-50 w-full border-b border-black bg-white"
      >
        <Container className="flex items-center justify-between py-5 lg:py-6">
          {/* Desktop: links à esquerda */}
          <nav className="hidden w-[340px] shrink-0 items-center gap-8 whitespace-nowrap lg:flex">
            {LEFT_LINKS.map(({ label, href }) => (
              <a key={label} href={endereco(href)} className={linkDesktop}>
                {label}
              </a>
            ))}
          </nav>

          <a
            href={naHome ? "#topo" : "/"}
            className="block h-10 w-[35px] shrink-0 lg:h-12 lg:w-[42px]"
            aria-label="Atêlie Delazari"
          >
            <img
              src="/images/logo-mark.svg"
              alt="Atêlie Delazari"
              className="h-full w-full"
            />
          </a>

          {/* Desktop: links à direita */}
          <nav className="hidden w-[340px] shrink-0 items-center justify-end gap-8 whitespace-nowrap lg:flex">
            {RIGHT_LINKS.map(({ label, href }) => (
              <a key={label} href={endereco(href)} className={linkDesktop}>
                {label}
              </a>
            ))}
          </nav>

          {/* Mobile / tablet: botão do menu */}
          <button
            type="button"
            onClick={() => setOpen(true)}
            aria-label="Abrir menu"
            aria-expanded={open}
            aria-controls="menu-mobile"
            className="-mr-2 flex h-10 w-10 flex-col items-center justify-center gap-[6px] p-2 lg:hidden"
          >
            <span className="block h-px w-6 bg-black" />
            <span className="block h-px w-6 bg-black" />
            <span className="block h-px w-6 bg-black" />
          </button>
        </Container>
      </header>

      {/* ---- Menu mobile ----------------------------------------------------
          Fica fora do <header> de propósito: quando a navbar se esconde ela
          ganha um `transform`, e um `transform` no ancestral faria este painel
          `fixed` passar a se posicionar por ela, e não pela tela. */}
      <div
        id="menu-mobile"
        aria-hidden={!open}
        className={`menu-mobile fixed inset-0 z-[60] flex flex-col overflow-y-auto bg-white lg:hidden ${
          open ? "menu-aberto" : "pointer-events-none"
        }`}
      >
        <div className="flex items-start justify-between px-6 pb-10 pt-7 md:px-10">
          <img
            src="/images/logo-horizontal.svg"
            alt="Atêlie Delazari"
            className="menu-linha h-7 w-auto"
          />

          <button
            type="button"
            onClick={fechar}
            aria-label="Fechar menu"
            className="menu-linha -mr-1 -mt-2 flex size-11 shrink-0 items-center justify-center rounded-full bg-[#eaeaea] transition-colors duration-300 hover:bg-black/10"
          >
            <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden>
              <path d="M1 1L15 15M15 1L1 15" stroke="black" strokeWidth="1.2" />
            </svg>
          </button>
        </div>

        <nav className="flex flex-col border-t border-black/20 px-6 py-8 md:px-10">
          {MENU.map(({ label, href }, i) => (
            <a
              key={label}
              href={endereco(href)}
              onClick={fechar}
              style={{ "--i": i } as React.CSSProperties}
              className="menu-linha w-fit py-1.5 font-condensed-light text-[clamp(2rem,9vw,3rem)] uppercase leading-[1.15] tracking-[-1px] text-black transition-opacity duration-300 hover:opacity-50"
            >
              {label}
            </a>
          ))}
        </nav>

        <div className="flex flex-col gap-8 border-t border-black/20 px-6 pb-14 pt-8 md:px-10">
          <a
            href={whatsappLink(loja)}
            target="_blank"
            rel="noopener noreferrer"
            onClick={fechar}
            style={{ "--i": MENU.length } as React.CSSProperties}
            className="menu-linha w-fit font-condensed text-xl uppercase tracking-[1px] text-black transition-opacity duration-300 hover:opacity-50"
          >
            Fazer encomenda
          </a>

          <div
            className="menu-linha flex flex-col gap-2"
            style={{ "--i": MENU.length + 1 } as React.CSSProperties}
          >
            <p className="font-condensed-light text-xs tracking-[3px] text-black/40">
              SOCIAL
            </p>
            {social(loja).map(({ label, href }) => (
              <a
                key={label}
                href={endereco(href)}
                target={href.startsWith("http") ? "_blank" : undefined}
                rel={href.startsWith("http") ? "noopener noreferrer" : undefined}
                onClick={fechar}
                className="w-fit font-condensed-light text-lg text-black transition-opacity duration-300 hover:opacity-50"
              >
                {label}
              </a>
            ))}
          </div>
        </div>
      </div>
    </>
  );
}
