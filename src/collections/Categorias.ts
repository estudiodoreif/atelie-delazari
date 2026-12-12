import type { CollectionConfig } from "payload";
import { campoDoEstudio, publicoSeAtivo } from "./acesso";
import { aoApagar, aoMudar } from "./hooks";
import { slugDoNome } from "./slug";

/**
 * As categorias da vitrine "Navegue por categorias". O enquadramento da foto vem do Figma (card base de
 * 316×532, em cqw) e só o estúdio mexe nele, no /admin: um número errado tira a peça do card.
 */
export const Categorias: CollectionConfig = {
  slug: "categorias",
  labels: { singular: "Categoria", plural: "Categorias" },
  admin: { useAsTitle: "nome", defaultColumns: ["nome", "ordem", "ativa"], group: "Loja" },
  defaultSort: "ordem",
  access: { read: publicoSeAtivo("ativa") },
  hooks: { afterChange: [aoMudar], afterDelete: [aoApagar] },
  fields: [
    {
      type: "row",
      fields: [
        { name: "nome", type: "text", label: "Nome", required: true },
        { name: "ordem", type: "number", label: "Ordem", defaultValue: 0 },
        { name: "ativa", type: "checkbox", label: "Ativa", defaultValue: true },
      ],
    },
    { name: "foto", type: "upload", relationTo: "midia", label: "Foto do card" },
    {
      name: "enquadramento",
      type: "json",
      label: "Enquadramento da foto",
      access: { update: campoDoEstudio },
      admin: {
        description:
          "{ \"foto\": { \"w\", \"h\", \"x\", \"y\" }, \"giro\"?: { \"w\", \"h\", \"transform\" } }, em cqw, escala do Figma (card 316×532). Vazio: a foto ocupa o card.",
      },
    },
    { name: "slug", type: "text", unique: true, index: true, admin: { position: "sidebar" }, hooks: { beforeValidate: [slugDoNome] } },
  ],
};
