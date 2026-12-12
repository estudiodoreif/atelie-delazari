import "server-only";
import config from "@payload-config";
import { getPayload } from "payload";
import { cache } from "react";
import type { Midia } from "@/payload-types";
import { IMAGENS_PADRAO, type ImagemDoSite, type ImagensDoSite, type SecaoId } from "@/lib/imagens";

type Linha = { imagem?: number | Midia | null; fixa?: string | null; alt?: string | null };

const daLinha = (l: Linha): ImagemDoSite => {
  const m = l.imagem;
  return {
    imagemId: m && typeof m === "object" ? m.id : typeof m === "number" ? m : null,
    imagemUrl: m && typeof m === "object" ? (m.url ?? "") : "",
    fixa: l.fixa ?? "",
    alt: l.alt ?? "",
  };
};

/** As imagens do site; cada seção vazia (ou sem nenhuma foto válida) volta às originais. */
export const getImagensDoSite = cache(async (): Promise<ImagensDoSite> => {
  const payload = await getPayload({ config });
  const g = (await payload.findGlobal({ slug: "imagens", depth: 1 })) as unknown as Partial<Record<SecaoId, Linha[] | null>>;
  const secao = (id: SecaoId) => {
    const lista = (g[id] ?? []).map(daLinha).filter((i) => i.imagemUrl || i.fixa);
    return lista.length ? lista : IMAGENS_PADRAO[id];
  };
  return { topo: secao("topo"), faixa: secao("faixa"), orbita: secao("orbita"), galeria: secao("galeria") };
});
