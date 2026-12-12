import "server-only";
import config from "@payload-config";
import { getPayload } from "payload";
import { cache } from "react";
import type { Midia } from "@/payload-types";
import { LINKS_PADRAO, type PaginaDeLinks } from "@/lib/links";

const midia = (m: number | Midia | null | undefined) => (m && typeof m === "object" ? { id: m.id, url: m.url ?? "" } : { id: typeof m === "number" ? m : null, url: "" });

/** A página de links como está no CMS; enquanto ninguém salvou pelo painel, a lista padrão. */
export const getPaginaDeLinks = cache(async (): Promise<PaginaDeLinks> => {
  const payload = await getPayload({ config });
  const g = await payload.findGlobal({ slug: "links", depth: 1 });
  if (!g.salva) return LINKS_PADRAO;
  const foto = midia(g.foto);
  return {
    salva: true,
    fotoId: foto.id,
    fotoUrl: foto.url,
    nome: g.nome ?? "",
    frase: g.frase ?? "",
    mostrarInstagram: g.mostrarInstagram ?? true,
    mostrarWhatsapp: g.mostrarWhatsapp ?? true,
    mostrarFacebook: g.mostrarFacebook ?? false,
    botoes: (g.botoes ?? []).map((b) => {
      const img = midia(b.imagem);
      return { titulo: b.titulo, url: b.url, imagemId: img.id, imagemUrl: img.url, imagemFixa: b.imagemFixa ?? "", ativo: b.ativo ?? true };
    }),
  };
});
