import type { CollectionConfig } from "payload";
import { ORIGENS_CLIENTE, comoOpcoes } from "../painel/opcoes";

/** Quem compra do ateliê. Privado: sem regra de acesso, só quem está logado lê ou escreve. */
export const Clientes: CollectionConfig = {
  slug: "clientes",
  labels: { singular: "Cliente", plural: "Clientes" },
  admin: { useAsTitle: "nome", defaultColumns: ["nome", "whatsapp", "cidade", "origem"], group: "Painel" },
  defaultSort: "nome",
  fields: [
    {
      type: "row",
      fields: [
        { name: "nome", type: "text", label: "Nome", required: true },
        { name: "whatsapp", type: "text", label: "WhatsApp", admin: { description: "Com DDD: (47) 99999-9999." } },
        { name: "email", type: "email", label: "E-mail" },
      ],
    },
    {
      type: "row",
      fields: [
        { name: "cidade", type: "text", label: "Cidade" },
        { name: "uf", type: "text", label: "UF", maxLength: 2 },
        { name: "origem", type: "select", label: "De onde veio", options: comoOpcoes(ORIGENS_CLIENTE) },
        { name: "ativo", type: "checkbox", label: "Ativo", defaultValue: true },
      ],
    },
    { name: "notas", type: "textarea", label: "Notas" },
  ],
};
