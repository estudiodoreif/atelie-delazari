import type { MetadataRoute } from "next";
import { enderecoDoSite } from "@/lib/site";

/** O painel e o /admin ficam fora dos buscadores; o resto, aberto, com o mapa do site. */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", allow: "/", disallow: ["/painel", "/admin", "/api"] },
    sitemap: `${enderecoDoSite()}/sitemap.xml`,
  };
}
