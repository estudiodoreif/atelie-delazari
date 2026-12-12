import type { CollectionConfig } from "payload";
import { CATEGORIAS_CAIXA, FORMAS_PAGAMENTO, TIPOS_LANCAMENTO, comoOpcoes } from "../painel/opcoes";

const DIA = { date: { pickerAppearance: "dayOnly" as const, displayFormat: "dd/MM/yyyy" } };

/**
 * O caixa do ateliê até 12/12/2026, quando o dinheiro passou a morar nas Finanças (schema "dinheiro"). Fica
 * como arquivo: só o estúdio vê no /admin, e o painel não lê nem escreve mais aqui. Nada se apaga.
 */
export const Lancamentos: CollectionConfig = {
  slug: "lancamentos",
  labels: { singular: "Lançamento", plural: "Lançamentos" },
  admin: { useAsTitle: "descricao", defaultColumns: ["descricao", "tipo", "valor", "vencimento", "pagoEm"], group: "Arquivo", hidden: ({ user }) => (user as { papel?: string } | null)?.papel !== "estudio" },
  defaultSort: "-vencimento",
  access: {
    read: ({ req }) => (req.user as { papel?: string } | null)?.papel === "estudio",
    create: () => false,
    update: ({ req }) => (req.user as { papel?: string } | null)?.papel === "estudio",
    delete: () => false,
  },
  fields: [
    {
      type: "row",
      fields: [
        { name: "tipo", type: "select", label: "Tipo", required: true, defaultValue: "entrada", options: comoOpcoes(TIPOS_LANCAMENTO), index: true },
        { name: "descricao", type: "text", label: "Descrição", required: true },
        { name: "categoria", type: "select", label: "Categoria", required: true, options: comoOpcoes(CATEGORIAS_CAIXA) },
      ],
    },
    {
      type: "row",
      fields: [
        { name: "valor", type: "number", label: "Valor (centavos)", required: true, min: 0 },
        { name: "vencimento", type: "date", label: "Data", required: true, index: true, admin: DIA },
        { name: "pagoEm", type: "date", label: "Pago em", index: true, admin: DIA },
        { name: "forma", type: "select", label: "Forma", options: comoOpcoes(FORMAS_PAGAMENTO) },
      ],
    },
    {
      type: "row",
      fields: [
        { name: "pedido", type: "relationship", relationTo: "pedidos", label: "Pedido", index: true },
        { name: "cliente", type: "relationship", relationTo: "clientes", label: "Cliente", index: true },
      ],
    },
    // O que gerou o lançamento ("pedido:<id>:sinal"), para confirmar o pedido de novo não duplicar.
    { name: "chave", type: "text", unique: true, admin: { hidden: true } },
  ],
};
