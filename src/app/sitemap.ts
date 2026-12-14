import type { MetadataRoute } from "next";
import { getSlugsDosProdutos } from "@/lib/cms";
import { enderecoDoSite } from "@/lib/site";

/** O mapa do site para os buscadores (14/12/2026): a home, o catálogo, a página de links e cada peça no ar. */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = enderecoDoSite();
  const slugs = await getSlugsDosProdutos();
  return [
    { url: `${base}/`, changeFrequency: "weekly", priority: 1 },
    { url: `${base}/catalogo`, changeFrequency: "weekly", priority: 0.9 },
    { url: `${base}/links`, changeFrequency: "monthly", priority: 0.3 },
    ...slugs.map((slug) => ({ url: `${base}/catalogo/${slug}`, changeFrequency: "weekly" as const, priority: 0.8 })),
  ];
}
