import type { Access, CollectionConfig } from "payload";

/** Cada um só vê, muda e apaga as próprias notas, inclusive o estúdio. */
const soAsMinhas: Access = ({ req }) => (req.user ? { dono: { equals: req.user.id } } : false);

/**
 * Pastas e notas (12/12/2026): o bloco de notas da barra lateral, como o do studio. Notas e pastas numa lista
 * só: a pasta agrupa notas (e outras pastas) pelo `parent`; o texto é um documento no estilo Notion
 * (NoteEditor). Cada pessoa tem as suas: o dono é quem criou, e ninguém mais lê.
 */
export const Notas: CollectionConfig = {
  slug: "notas",
  labels: { singular: "Nota", plural: "Notas" },
  admin: { useAsTitle: "title", defaultColumns: ["title", "kind", "parent", "updatedAt"], group: "Painel", hidden: ({ user }) => (user as { papel?: string } | null)?.papel !== "estudio" },
  defaultSort: "title",
  access: { read: soAsMinhas, update: soAsMinhas, delete: soAsMinhas, create: ({ req }) => Boolean(req.user) },
  hooks: {
    beforeChange: [
      ({ data, operation, req }) => {
        if (operation === "create" && req.user) return { ...data, dono: req.user.id };
        return data;
      },
    ],
  },
  fields: [
    {
      type: "row",
      fields: [
        { name: "title", type: "text", label: "Título" },
        {
          name: "kind",
          type: "select",
          label: "Tipo",
          required: true,
          defaultValue: "note",
          index: true,
          options: [
            { label: "Nota", value: "note" },
            { label: "Pasta", value: "folder" },
          ],
        },
      ],
    },
    { name: "parent", type: "relationship", relationTo: "notas", label: "Pasta", index: true, filterOptions: { kind: { equals: "folder" } } },
    { name: "body", type: "json", label: "Texto" },
    { name: "dono", type: "relationship", relationTo: "usuarios", label: "Dono", index: true, admin: { readOnly: true, position: "sidebar" }, access: { update: () => false } },
  ],
};
