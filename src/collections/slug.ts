import type { FieldHook } from "payload";

/** "Tábua de Queijos" → "tabua-de-queijos". */
export const paraSlug = (texto: string) =>
  texto
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

/** Preenche o slug a partir do nome quando ele vem vazio. */
export const slugDoNome: FieldHook = ({ value, data }) =>
  typeof value === "string" && value.trim() ? paraSlug(value) : data?.nome ? paraSlug(String(data.nome)) : value;
