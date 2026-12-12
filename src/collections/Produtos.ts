import type { CollectionConfig } from "payload";
import { ACABAMENTOS, GENEROS, SITUACOES, TECNICAS, comoOpcoes } from "../painel/opcoes";
import { publicoSeAtivo } from "./acesso";
import { aoApagar, aoMudar } from "./hooks";
import { slugDoNome } from "./slug";

const CENTAVOS = "Em centavos: 7990 é R$ 79,90. No painel, o campo já aparece em reais.";

/**
 * As peças da loja. A venda é pelo WhatsApp: a situação decide o botão do card (comprar, encomendar ou
 * avise-me) e a mensagem já sai com a peça, a madeira e o preço. Preço sempre em centavos inteiros.
 */
export const Produtos: CollectionConfig = {
  slug: "produtos",
  labels: { singular: "Produto", plural: "Produtos" },
  admin: { useAsTitle: "nome", defaultColumns: ["nome", "categoria", "preco", "situacao", "publicado"], group: "Loja" },
  defaultSort: "ordem",
  access: { read: publicoSeAtivo("publicado") },
  hooks: { afterChange: [aoMudar], afterDelete: [aoApagar] },
  fields: [
    {
      type: "tabs",
      tabs: [
        {
          label: "Peça",
          fields: [
            {
              type: "row",
              fields: [
                { name: "nome", type: "text", label: "Nome", required: true },
                { name: "categoria", type: "relationship", relationTo: "categorias", label: "Categoria", required: true, index: true },
              ],
            },
            {
              type: "row",
              fields: [
                { name: "madeira", type: "relationship", relationTo: "madeiras", label: "Madeira (a da foto)", required: true },
                { name: "outrasMadeiras", type: "relationship", relationTo: "madeiras", hasMany: true, label: "Também faço em" },
              ],
            },
            {
              type: "row",
              fields: [
                { name: "tecnica", type: "select", label: "Técnica", required: true, defaultValue: "feito", options: comoOpcoes(TECNICAS) },
                { name: "genero", type: "select", label: "Gênero do nome", required: true, defaultValue: "o", options: comoOpcoes(GENEROS) },
                { name: "acabamento", type: "select", label: "Acabamento", options: comoOpcoes(ACABAMENTOS) },
              ],
            },
            {
              name: "chamada",
              type: "text",
              label: "Linha do card",
              admin: { description: "Vazio: sai sozinha da técnica e da madeira (FEITO EM MADEIRA ÂMBAR)." },
            },
            { name: "descricao", type: "textarea", label: "Descrição" },
            { name: "cuidados", type: "textarea", label: "Cuidados de uso" },
          ],
        },
        {
          label: "Preço e venda",
          fields: [
            {
              type: "row",
              fields: [
                { name: "preco", type: "number", label: "Preço", min: 0, admin: { description: CENTAVOS } },
                { name: "precoPromocional", type: "number", label: "Preço promocional", min: 0, admin: { description: CENTAVOS } },
                { name: "sobConsulta", type: "checkbox", label: "Preço sob consulta", defaultValue: false },
              ],
            },
            {
              type: "row",
              fields: [
                { name: "situacao", type: "select", label: "Situação", required: true, defaultValue: "pronta", options: comoOpcoes(SITUACOES), index: true },
                {
                  name: "quantidade",
                  type: "number",
                  label: "Quantidade em estoque",
                  min: 0,
                  admin: { condition: (_, s) => s?.situacao === "pronta", description: "Vazio: não controla a quantidade." },
                },
                {
                  name: "prazoDias",
                  type: "number",
                  label: "Prazo de produção (dias)",
                  min: 0,
                  admin: { condition: (_, s) => s?.situacao === "encomenda" },
                },
              ],
            },
            {
              name: "medidas",
              type: "group",
              label: "Medidas",
              fields: [
                {
                  type: "row",
                  fields: [
                    { name: "largura", type: "number", label: "Largura (cm)", min: 0 },
                    { name: "altura", type: "number", label: "Altura (cm)", min: 0 },
                    { name: "profundidade", type: "number", label: "Profundidade (cm)", min: 0 },
                    { name: "diametro", type: "number", label: "Diâmetro (cm)", min: 0 },
                    { name: "peso", type: "number", label: "Peso (g)", min: 0 },
                  ],
                },
              ],
            },
          ],
        },
        {
          label: "Fotos e vitrine",
          fields: [
            {
              name: "foto",
              type: "upload",
              relationTo: "midia",
              label: "Foto principal",
              required: true,
              admin: { description: "PNG ou WebP com fundo transparente: o card é branco e mostra a peça inteira." },
            },
            { name: "galeria", type: "upload", relationTo: "midia", hasMany: true, label: "Mais fotos" },
            {
              type: "row",
              fields: [
                { name: "destaque", type: "checkbox", label: "Em destaque na home", defaultValue: false },
                {
                  name: "ordemDestaque",
                  type: "number",
                  label: "Ordem no banner",
                  defaultValue: 0,
                  admin: { condition: (_, s) => Boolean(s?.destaque) },
                },
                { name: "noKit", type: "checkbox", label: "Entra no Monte seu kit", defaultValue: true },
              ],
            },
            {
              name: "fundoDestaque",
              type: "upload",
              relationTo: "midia",
              label: "Fundo do banner",
              admin: { condition: (_, s) => Boolean(s?.destaque), description: "A foto de ambiente atrás da peça no banner." },
              validate: (valor: unknown, { siblingData }: { siblingData: { destaque?: boolean } }) =>
                siblingData?.destaque && !valor ? "Um produto em destaque precisa do fundo do banner." : true,
            },
          ],
        },
      ],
    },
    { name: "publicado", type: "checkbox", label: "Publicado", defaultValue: true, index: true, admin: { position: "sidebar" } },
    { name: "ordem", type: "number", label: "Ordem", defaultValue: 0, admin: { position: "sidebar" } },
    { name: "slug", type: "text", unique: true, index: true, admin: { position: "sidebar" }, hooks: { beforeValidate: [slugDoNome] } },
  ],
};
