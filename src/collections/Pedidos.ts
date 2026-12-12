import type { CollectionAfterChangeHook, CollectionBeforeChangeHook, CollectionConfig } from "payload";
import { sincronizarPedido } from "../painel/financas-do-atelie";
import { CANAIS, ENTREGAS, ETAPAS_PEDIDO, FORMAS_PAGAMENTO, comoOpcoes } from "../painel/opcoes";

const DIA = { date: { pickerAppearance: "dayOnly" as const, displayFormat: "dd/MM/yyyy" } };

type Item = { quantidade?: number | null; precoUnitario?: number | null };

/** Número sequencial (#1, #2…) e total, sempre calculados aqui: o painel nunca guarda um total à mão. */
const calcular: CollectionBeforeChangeHook = async ({ data, operation, req, originalDoc }) => {
  const itens: Item[] = data.itens ?? originalDoc?.itens ?? [];
  const subtotal = itens.reduce((soma, i) => soma + (i.quantidade ?? 1) * (i.precoUnitario ?? 0), 0);
  const desconto = data.desconto ?? originalDoc?.desconto ?? 0;
  const frete = data.frete ?? originalDoc?.frete ?? 0;
  const total = Math.max(0, subtotal - desconto + frete);
  if (operation === "create" && !data.numero) {
    const { docs } = await req.payload.find({ collection: "pedidos", sort: "-numero", limit: 1, depth: 0, req });
    data.numero = ((docs[0]?.numero as number | undefined) ?? 0) + 1;
  }
  return { ...data, total };
};

/**
 * O dinheiro do pedido nas Finanças do dono (src/painel/financas-do-atelie.ts): confirmado, entram o sinal e o
 * restante como recebimentos do ateliê; editado, eles acompanham; cancelado, sai o que não foi recebido.
 */
const lancarNasFinancas: CollectionAfterChangeHook = async ({ doc, req }) => {
  try {
    await sincronizarPedido(req.payload, doc, req);
  } catch (e) {
    // As Finanças nunca impedem de salvar um pedido.
    req.payload.logger.error({ err: e, msg: "Não deu para levar o pedido às Finanças" });
  }
  return doc;
};

/** Os pedidos e encomendas, do primeiro contato à entrega. Privado. */
export const Pedidos: CollectionConfig = {
  slug: "pedidos",
  labels: { singular: "Pedido", plural: "Pedidos" },
  admin: { useAsTitle: "titulo", defaultColumns: ["numero", "cliente", "etapa", "total", "prazo"], group: "Painel" },
  defaultSort: "-numero",
  hooks: { beforeChange: [calcular], afterChange: [lancarNasFinancas] },
  fields: [
    {
      type: "row",
      fields: [
        { name: "numero", type: "number", label: "Número", index: true, admin: { readOnly: true } },
        { name: "titulo", type: "text", label: "Título", admin: { description: "Opcional: \"Kit de presente da Ana\"." } },
        { name: "cliente", type: "relationship", relationTo: "clientes", label: "Cliente", index: true },
      ],
    },
    {
      type: "row",
      fields: [
        { name: "etapa", type: "select", label: "Etapa", required: true, defaultValue: "novo", options: comoOpcoes(ETAPAS_PEDIDO), index: true },
        { name: "canal", type: "select", label: "Canal", defaultValue: "whatsapp", options: comoOpcoes(CANAIS) },
        { name: "prazo", type: "date", label: "Entrega prometida", index: true, admin: DIA },
        // A ordem dentro da coluna do quadro, gravada ao arrastar.
        { name: "posicao", type: "number", defaultValue: 0, admin: { hidden: true } },
      ],
    },
    {
      name: "itens",
      type: "array",
      label: "Itens",
      labels: { singular: "Item", plural: "Itens" },
      fields: [
        {
          type: "row",
          fields: [
            { name: "produto", type: "relationship", relationTo: "produtos", label: "Produto" },
            { name: "descricao", type: "text", label: "Descrição", admin: { description: "O nome guardado no pedido, ou uma peça sob medida." } },
            { name: "madeira", type: "relationship", relationTo: "madeiras", label: "Madeira" },
          ],
        },
        {
          type: "row",
          fields: [
            { name: "quantidade", type: "number", label: "Qtd.", min: 1, defaultValue: 1 },
            { name: "precoUnitario", type: "number", label: "Preço unitário (centavos)", min: 0, admin: { description: "Guardado no pedido: reajustar o produto não muda o pedido." } },
            { name: "personalizacao", type: "text", label: "Personalização" },
          ],
        },
      ],
    },
    {
      type: "row",
      fields: [
        { name: "desconto", type: "number", label: "Desconto (centavos)", min: 0, defaultValue: 0 },
        { name: "frete", type: "number", label: "Frete (centavos)", min: 0, defaultValue: 0 },
        { name: "total", type: "number", label: "Total (centavos)", admin: { readOnly: true } },
      ],
    },
    {
      type: "row",
      fields: [
        { name: "formaPagamento", type: "select", label: "Pagamento", options: comoOpcoes(FORMAS_PAGAMENTO) },
        { name: "sinal", type: "number", label: "Sinal (centavos)", min: 0, defaultValue: 0 },
        { name: "sinalPagoEm", type: "date", label: "Sinal pago em", admin: DIA },
      ],
    },
    {
      type: "row",
      fields: [
        { name: "entrega", type: "select", label: "Entrega", options: comoOpcoes(ENTREGAS) },
        { name: "rastreio", type: "text", label: "Código de rastreio" },
        { name: "entregueEm", type: "date", label: "Entregue em", admin: DIA },
      ],
    },
    { name: "notas", type: "textarea", label: "Notas" },
  ],
};
