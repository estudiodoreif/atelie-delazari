import path from "node:path";
import type { CollectionConfig } from "payload";
import { aoApagar, aoMudar } from "./hooks";

/**
 * As fotos da loja: produtos, fundos dos destaques e categorias. Em produção vão para o Vercel Blob
 * (plugin em payload.config.ts); no desenvolvimento, para media/ na raiz, fora do git.
 *
 * Só o original é guardado: o site usa <img> direto, e as fotos já chegam em .webp no tamanho certo.
 */
export const Midia: CollectionConfig = {
  slug: "midia",
  labels: { singular: "Foto", plural: "Fotos" },
  access: { read: () => true },
  hooks: { afterChange: [aoMudar], afterDelete: [aoApagar] },
  upload: {
    // A raiz do projeto, e não a pasta deste arquivo: empacotado pelo Turbopack, import.meta.url aponta
    // para dentro do pacote (ver importMap.baseDir em payload.config.ts).
    staticDir: path.resolve(process.cwd(), "media"),
    mimeTypes: ["image/*"],
    crop: false,
    focalPoint: false,
  },
  fields: [
    {
      name: "alt",
      type: "text",
      label: "Texto alternativo",
      admin: { description: "Descreve a foto para quem não enxerga e para os buscadores." },
    },
  ],
};
