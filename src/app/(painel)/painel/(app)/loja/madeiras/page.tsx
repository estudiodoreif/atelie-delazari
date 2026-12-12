import type { Metadata } from "next";
import { MadeirasTela } from "@/painel/telas/LojaListas";
import { getMadeiras } from "@/painel/dados";

export const metadata: Metadata = { title: "Madeiras" };

export default async function MadeirasPage() {
  return <MadeirasTela madeiras={await getMadeiras()} />;
}
