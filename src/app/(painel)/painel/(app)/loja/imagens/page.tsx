import type { Metadata } from "next";
import { requireUser } from "@/painel/auth";
import { getImagensDoSite } from "@/lib/imagens-cms";
import ImagensTela from "@/painel/telas/ImagensTela";

export const metadata: Metadata = { title: "Imagens do site" };

export default async function ImagensPage() {
  await requireUser();
  return <ImagensTela inicial={await getImagensDoSite()} />;
}
