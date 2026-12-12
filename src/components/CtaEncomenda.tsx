import Container from "./ui/Container";
import { whatsappLink, type LojaVitrine } from "@/lib/loja";

export default function CtaEncomenda({ loja }: { loja: LojaVitrine }) {
  return (
    <section className="w-full bg-white">
      <Container className="py-10 md:py-14 lg:py-16">
        <div
          data-anim="escala"
          className="flex w-full flex-col items-center justify-center gap-10 overflow-clip rounded-2xl bg-black px-6 py-12 md:gap-14 md:px-12 md:py-16 lg:gap-16 lg:px-16 lg:py-20"
        >
          {/* Lockup ESTD · logo · 2023 (proporções do Figma: 471.33 x 80) */}
          <div className="relative aspect-[471.33/80] w-full max-w-[471.33px]">
            <img
              src="/images/estd-2023.svg"
              alt="ESTD 2023"
              className="absolute left-0 h-[30.603%] w-full"
              style={{ top: "33.35%" }}
            />
            <img
              src="/images/logo-branco.svg"
              alt="Atêlie Delazari"
              className="absolute top-0 h-full w-[14.639%]"
              style={{ left: "43.001%" }}
            />
          </div>

          <div className="flex flex-col items-center gap-5 text-white md:gap-6">
            <h2 className="text-center font-condensed-light text-[clamp(2rem,6.5vw,6rem)] uppercase leading-[0.85] tracking-[-2px] lg:whitespace-nowrap">
              Quer encomendar uma peça exclusiva?
            </h2>
            <p className="max-w-[1040px] text-center font-condensed-light text-[clamp(1rem,1.9vw,2rem)]">
              Precisando de uma peça ou um jogo de peças exclusivo? Entre em
              contato para solicitar um orçamento personalizado
            </p>
          </div>

          <a
            href={whatsappLink(loja)}
            target="_blank"
            rel="noopener noreferrer"
            className="btn flex h-16 items-center justify-center rounded-full bg-white px-8 font-condensed text-xl text-black hover:opacity-80 md:h-20 md:px-12 md:text-[32px]"
          >
            ENTRE EM CONTATO
          </a>
        </div>
      </Container>
    </section>
  );
}
