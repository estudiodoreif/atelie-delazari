import type { GlobalConfig } from "payload";
import { aoMudarGlobal } from "../collections/hooks";

const MARCADORES = "Marcadores: {produto}, {madeira}, {preco}, {prazo}, {lista}, {minimo}.";

/** Os dados da loja que aparecem no site: contato, regra do kit e as mensagens do WhatsApp. */
export const Loja: GlobalConfig = {
  slug: "loja",
  label: "Loja",
  admin: { group: "Loja" },
  access: { read: () => true },
  hooks: { afterChange: [aoMudarGlobal] },
  fields: [
    {
      type: "tabs",
      tabs: [
        {
          label: "Contato",
          fields: [
            {
              type: "row",
              fields: [
                { name: "whatsapp", type: "text", label: "WhatsApp", required: true, admin: { description: "Só números, com 55 e DDD: 5547991869689." } },
                { name: "telefone", type: "text", label: "Telefone (como aparece)" },
                { name: "email", type: "email", label: "E-mail" },
              ],
            },
            {
              type: "row",
              fields: [
                { name: "instagram", type: "text", label: "Instagram (link)" },
                { name: "facebook", type: "text", label: "Facebook (link)" },
                { name: "cidade", type: "text", label: "Cidade" },
              ],
            },
          ],
        },
        {
          label: "Monte seu kit",
          fields: [
            {
              type: "row",
              fields: [
                { name: "kitMinimo", type: "number", label: "Peças para o desconto", required: true, min: 2, defaultValue: 3 },
                { name: "kitTexto", type: "text", label: "Texto do desconto", defaultValue: "Desconto especial na compra de 3 ou mais produtos." },
              ],
            },
          ],
        },
        {
          label: "Mensagens do WhatsApp",
          description: MARCADORES,
          fields: [
            { name: "msgGeral", type: "textarea", label: "Geral (menu, hero, rodapé)" },
            { name: "msgPronta", type: "textarea", label: "Peça a pronta entrega" },
            { name: "msgEncomenda", type: "textarea", label: "Peça sob encomenda" },
            { name: "msgEsgotado", type: "textarea", label: "Peça esgotada (avise-me)" },
            { name: "msgDestaque", type: "textarea", label: "Peça em destaque" },
            { name: "msgKit", type: "textarea", label: "Kit montado" },
            { name: "msgKitVazio", type: "textarea", label: "Kit ainda sem peças" },
            { name: "msgKitDesconto", type: "textarea", label: "Frase do desconto do kit" },
          ],
        },
      ],
    },
  ],
};
