import type { CollectionConfig } from "payload";
import { publicoSeAtivo } from "./acesso";
import { aoApagar, aoMudar } from "./hooks";
import { slugDoNome } from "./slug";

/** As madeiras do ateliê. Cada produto tem a da foto e, se quiser, outras em que também pode ser feito. */
export const Madeiras: CollectionConfig = {
  slug: "madeiras",
  labels: { singular: "Madeira", plural: "Madeiras" },
  admin: { useAsTitle: "nome", defaultColumns: ["nome", "frase", "ativa"], group: "Loja" },
  defaultSort: "ordem",
  access: { read: publicoSeAtivo("ativa") },
  hooks: { afterChange: [aoMudar], afterDelete: [aoApagar] },
  fields: [
    {
      type: "row",
      fields: [
        { name: "nome", type: "text", label: "Nome", required: true, admin: { description: "Como na lista: Âmbar, Nogueira." } },
        {
          name: "frase",
          type: "text",
          label: "Na frase",
          required: true,
          admin: { description: "Como entra no card: \"madeira âmbar\", \"madeira de nogueira\"." },
        },
      ],
    },
    {
      type: "row",
      fields: [
        { name: "tom", type: "text", label: "Tom", admin: { description: "A cor da amostra, em hexadecimal (#c8925a)." } },
        { name: "ordem", type: "number", label: "Ordem", defaultValue: 0 },
        { name: "ativa", type: "checkbox", label: "Ativa", defaultValue: true },
      ],
    },
    { name: "descricao", type: "textarea", label: "Descrição" },
    { name: "slug", type: "text", unique: true, index: true, admin: { position: "sidebar" }, hooks: { beforeValidate: [slugDoNome] } },
  ],
};
