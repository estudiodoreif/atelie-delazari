import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { cookies } from "next/headers";
import type { ReactNode } from "react";
import { rockwellCondensed } from "../(site)/fonts";
import { PAINEL, cssDaMarca } from "@/painel/painel.config";
import { THEME_COOKIE } from "@/painel/ui/sidebar";
import "./painel.css";

export const metadata: Metadata = {
  title: { default: `${PAINEL.marca.produto} · ${PAINEL.marca.nome}`, template: `%s · ${PAINEL.marca.produto}` },
  // Privado: fora dos buscadores.
  robots: { index: false, follow: false },
  // Webapp (12/12/2026): o painel instala como um app à parte, com o ícone escuro e abrindo em /painel. O
  // manifesto mora fora de /painel para o proxy não mandá-lo para o login.
  manifest: "/painel.webmanifest",
  icons: { apple: "/icones/painel-180.png" },
  appleWebApp: { capable: true, title: "Painel", statusBarStyle: "default" },
};

export const viewport: Viewport = { viewportFit: "cover", themeColor: "#f7f6f4" };

// Geist na interface e nos números, como no studio; os títulos na fonte da marca (Rockwell Nova Cond).
const sans = Geist({ subsets: ["latin", "latin-ext"], variable: "--font-geist" });
const mono = Geist_Mono({ subsets: ["latin"], variable: "--font-geist-mono" });

// Layout raiz do painel: separado do da loja (sem o cursor próprio, o preloader e as animações), em
// português, com o tema certo já no primeiro quadro e as cores da marca por cima dos tokens do núcleo.
export default async function PainelRootLayout({ children }: { children: ReactNode }) {
  const theme = (await cookies()).get(THEME_COOKIE)?.value === "dark" ? "dark" : "light";
  return (
    <html lang="pt-BR" data-theme={theme} className={`h-full antialiased ${sans.variable} ${mono.variable} ${rockwellCondensed.variable}`}>
      <head>
        <style dangerouslySetInnerHTML={{ __html: cssDaMarca() }} />
      </head>
      <body className="min-h-full text-[14px]" suppressHydrationWarning>
        {children}
      </body>
    </html>
  );
}
