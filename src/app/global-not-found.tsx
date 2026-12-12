import type { Metadata } from "next";
import { rockwellCondensed, rockwellCondensedLight } from "./(site)/fonts";
import "./(site)/globals.css";

// 404 dos endereços que não existem. O site, o painel e o /admin têm layouts raiz separados, então não há
// um layout comum para embrulhar a página: ela traz o próprio <html> e os estilos do site.
export const metadata: Metadata = { title: "Página não encontrada · Atêlie Delazari" };

export default function GlobalNotFound() {
  return (
    <html lang="pt-BR" className={`${rockwellCondensed.variable} ${rockwellCondensedLight.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col items-center justify-center gap-6 bg-white px-6 text-black">
        <img src="/images/logo-mark.svg" alt="Atêlie Delazari" className="h-12" />
        <h1 className="text-center font-condensed-light text-[clamp(2rem,4.4vw,4rem)] uppercase tracking-[-2px]">Esta página não existe</h1>
        <a href="/" className="rounded-full bg-black px-6 py-2.5 font-condensed text-lg text-white hover:opacity-80">
          VOLTAR PARA A LOJA
        </a>
      </body>
    </html>
  );
}
