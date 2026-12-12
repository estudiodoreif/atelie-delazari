import type { GlobalConfig } from "payload";
import { aoMudarGlobal } from "../collections/hooks";

/**
 * A página de links (12/12/2026): o "linktree" do ateliê, em /links, para o link da bio do Instagram. Foto,
 * nome, frase, os ícones das redes (vêm dos dados da loja) e a lista de botões, na ordem do painel. Um botão
 * com imagem vira um cartão grande. Enquanto ninguém salvou, o site usa a lista padrão (src/lib/links.ts).
 */
export const Links: GlobalConfig = {
  slug: "links",
  label: "Página de links",
  admin: { group: "Loja" },
  access: { read: () => true },
  hooks: { afterChange: [aoMudarGlobal] },
  fields: [
    { name: "salva", type: "checkbox", label: "Já foi salva pelo painel", admin: { hidden: true } },
    { name: "foto", type: "upload", relationTo: "midia", label: "Foto do perfil" },
    { name: "nome", type: "text", label: "Nome" },
    { name: "frase", type: "textarea", label: "Frase" },
    {
      type: "row",
      fields: [
        { name: "mostrarInstagram", type: "checkbox", label: "Ícone do Instagram", defaultValue: true },
        { name: "mostrarWhatsapp", type: "checkbox", label: "Ícone do WhatsApp", defaultValue: true },
        { name: "mostrarFacebook", type: "checkbox", label: "Ícone do Facebook", defaultValue: false },
      ],
    },
    {
      name: "botoes",
      type: "array",
      label: "Botões",
      fields: [
        {
          type: "row",
          fields: [
            { name: "titulo", type: "text", label: "Texto", required: true },
            { name: "url", type: "text", label: "Endereço", required: true },
          ],
        },
        { name: "imagem", type: "upload", relationTo: "midia", label: "Imagem (vira cartão grande)" },
        { name: "imagemFixa", type: "text", label: "Imagem do site", admin: { hidden: true } },
        { name: "ativo", type: "checkbox", label: "Aparece", defaultValue: true },
      ],
    },
  ],
};
