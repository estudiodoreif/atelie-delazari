import type { CollectionConfig } from "payload";
import { publicoSeAtivo } from "./acesso";
import { aoApagar, aoMudar } from "./hooks";

export const Depoimentos: CollectionConfig = {
  slug: "depoimentos",
  labels: { singular: "Depoimento", plural: "Depoimentos" },
  admin: { useAsTitle: "nome", defaultColumns: ["nome", "estrelas", "ativo"], group: "Loja" },
  defaultSort: "ordem",
  access: { read: publicoSeAtivo("ativo") },
  hooks: { afterChange: [aoMudar], afterDelete: [aoApagar] },
  fields: [
    {
      type: "row",
      fields: [
        { name: "nome", type: "text", label: "Nome", required: true },
        { name: "estrelas", type: "number", label: "Estrelas", required: true, min: 1, max: 5, defaultValue: 5 },
        { name: "ordem", type: "number", label: "Ordem", defaultValue: 0 },
        { name: "ativo", type: "checkbox", label: "Ativo", defaultValue: true },
      ],
    },
    { name: "texto", type: "textarea", label: "Texto", required: true },
  ],
};
