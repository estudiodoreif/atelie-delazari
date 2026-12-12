import type { Field, GlobalConfig } from "payload";
import { aoMudarGlobal } from "../collections/hooks";

const fotos = (name: string, label: string, maxRows: number): Field => ({
  name,
  type: "array",
  label,
  maxRows,
  fields: [
    { name: "imagem", type: "upload", relationTo: "midia", label: "Imagem" },
    { name: "fixa", type: "text", label: "Foto original", admin: { hidden: true } },
    { name: "alt", type: "text", label: "Descrição" },
  ],
});

/**
 * As imagens do site (12/12/2026): as fotos que eram fixas no código (topo, faixa, órbita e galeria), agora
 * trocadas pelo painel. Uma seção vazia volta às fotos originais (src/lib/imagens.ts); logos e elementos
 * gráficos não entram aqui.
 */
export const ImagensDoSite: GlobalConfig = {
  slug: "imagens",
  label: "Imagens do site",
  admin: { group: "Loja" },
  access: { read: () => true },
  hooks: { afterChange: [aoMudarGlobal] },
  fields: [fotos("topo", "Peças do topo", 8), fotos("faixa", "Foto da faixa", 1), fotos("orbita", "Peças da órbita", 12), fotos("galeria", "Galeria dos clientes", 8)],
};
