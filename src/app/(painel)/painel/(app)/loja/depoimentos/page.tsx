import type { Metadata } from "next";
import { DepoimentosTela } from "@/painel/telas/LojaListas";
import { getDepoimentos } from "@/painel/dados";

export const metadata: Metadata = { title: "Depoimentos" };

export default async function DepoimentosPage() {
  return <DepoimentosTela depoimentos={await getDepoimentos()} />;
}
