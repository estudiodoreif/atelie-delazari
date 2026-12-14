import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { rockwellCondensed, rockwellCondensedLight } from "./fonts";
import "./globals.css";
import { enderecoDoSite } from "@/lib/site";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  metadataBase: new URL(enderecoDoSite()),
  title: "Atêlie Delazari",
  description: "Peças únicas, feitas a mão em madeira nobre.",
  // Webapp (12/12/2026): instala como app no celular, com o ícone da loja (public/icones).
  manifest: "/manifest.webmanifest",
  icons: { apple: "/icones/loja-180.png" },
  appleWebApp: { capable: true, title: "Delazari", statusBarStyle: "default" },
};

export const viewport: Viewport = { themeColor: "#f7f6f4" };

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="pt-BR"
      className={`${geistSans.variable} ${geistMono.variable} ${rockwellCondensed.variable} ${rockwellCondensedLight.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
