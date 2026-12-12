import type { CollectionConfig } from "payload";
import { PAPEIS, comoOpcoes } from "../painel/opcoes";
import { campoDoEstudio, estudio } from "./acesso";

/**
 * Quem entra no painel (/painel) e no /admin, com a mesma conta e a mesma sessão. O estúdio (o Gustavo)
 * pode tudo; o dono (o Delazari) só o painel. A primeira conta criada é sempre do estúdio.
 */
export const Usuarios: CollectionConfig = {
  slug: "usuarios",
  labels: { singular: "Usuário", plural: "Usuários" },
  admin: { useAsTitle: "email", defaultColumns: ["email", "nome", "papel"] },
  // Uma semana por login: o painel é ferramenta do dia a dia, usada também no celular.
  auth: { tokenExpiration: 60 * 60 * 24 * 7 },
  access: {
    admin: ({ req }) => (req.user as { papel?: string } | null)?.papel === "estudio",
    create: estudio,
    delete: estudio,
    // Cada um lê e muda a própria conta; o estúdio, todas.
    read: ({ req }) => (req.user ? ((req.user as { papel?: string }).papel === "estudio" ? true : { id: { equals: req.user.id } }) : false),
    update: ({ req }) => (req.user ? ((req.user as { papel?: string }).papel === "estudio" ? true : { id: { equals: req.user.id } }) : false),
  },
  hooks: {
    beforeChange: [
      async ({ data, operation, req }) => {
        if (operation !== "create") return data;
        const { totalDocs } = await req.payload.count({ collection: "usuarios", req });
        return totalDocs === 0 ? { ...data, papel: "estudio" } : data;
      },
    ],
  },
  fields: [
    { name: "nome", type: "text", label: "Nome" },
    {
      name: "papel",
      type: "select",
      label: "Papel",
      required: true,
      defaultValue: "dono",
      options: comoOpcoes(PAPEIS),
      access: { update: campoDoEstudio },
    },
    {
      // O onboarding (12/12/2026): o que a pessoa já viu e fez (boas-vindas, primeiros passos, dicas por tela) e a
      // meta da casa. Cada um guarda o seu, para retomar em outro aparelho. Apagar o conteúdo recomeça o guia.
      name: "guia",
      type: "json",
      label: "Guia do painel",
      admin: { description: "Progresso do onboarding. Para a pessoa ver tudo de novo, apague o conteúdo e salve." },
    },
  ],
};
