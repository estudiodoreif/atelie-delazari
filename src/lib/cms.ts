import "server-only";
import config from "@payload-config";
import { getPayload } from "payload";
import { cache } from "react";
import type { Categoria, Depoimento, Madeira, Midia, Produto } from "@/payload-types";
import { linhaDoCard, precoDoCard, type Enquadramento, type ProdutoVitrine, type Vitrine } from "@/lib/loja";

// As leituras da home. Pela Local API do Payload (sem HTTP), que ignora as regras de acesso: por isso
// cada consulta filtra o que está no ar (publicado, ativa, ativo) ela mesma.

const url = (m: number | Midia | null | undefined) => (m && typeof m === "object" ? (m.url ?? "") : "");

function produtoVitrine(p: Produto): ProdutoVitrine {
  const madeira = typeof p.madeira === "object" ? (p.madeira as Madeira) : null;
  const frase = madeira?.frase ?? "";
  return {
    id: p.id,
    slug: p.slug ?? String(p.id),
    nome: p.nome,
    chamada: p.chamada?.trim() ? p.chamada.toUpperCase() : linhaDoCard(p.tecnica, p.genero, frase),
    madeira: frase.toUpperCase(),
    preco: precoDoCard(p),
    foto: url(p.foto),
    fundo: url(p.fundoDestaque) || null,
    situacao: p.situacao,
    prazo: p.situacao === "encomenda" && p.prazoDias ? `${p.prazoDias} dias` : null,
    noKit: p.noKit ?? true,
  };
}

export const getVitrine = cache(async (): Promise<Vitrine> => {
  const payload = await getPayload({ config });
  const [produtos, categorias, depoimentos, loja] = await Promise.all([
    payload.find({ collection: "produtos", where: { publicado: { equals: true } }, sort: "ordem", depth: 1, pagination: false }),
    payload.find({ collection: "categorias", where: { ativa: { equals: true } }, sort: "ordem", depth: 1, pagination: false }),
    payload.find({ collection: "depoimentos", where: { ativo: { equals: true } }, sort: "ordem", depth: 0, pagination: false }),
    payload.findGlobal({ slug: "loja", depth: 0 }),
  ]);

  const todos = produtos.docs.map((p) => ({ doc: p, vitrine: produtoVitrine(p) }));
  return {
    loja: {
      whatsapp: loja.whatsapp,
      telefone: loja.telefone ?? "",
      email: loja.email ?? "",
      instagram: loja.instagram ?? "",
      facebook: loja.facebook ?? "",
      kitMinimo: loja.kitMinimo ?? 3,
      kitTexto: loja.kitTexto ?? "",
      mensagens: {
        geral: loja.msgGeral ?? "",
        pronta: loja.msgPronta ?? "",
        encomenda: loja.msgEncomenda ?? "",
        esgotado: loja.msgEsgotado ?? "",
        destaque: loja.msgDestaque ?? "",
        kit: loja.msgKit ?? "",
        kitVazio: loja.msgKitVazio ?? "",
        kitDesconto: loja.msgKitDesconto ?? "",
      },
    },
    catalogo: todos.map((p) => p.vitrine),
    destaques: todos
      .filter((p) => p.doc.destaque && p.vitrine.fundo)
      .sort((a, b) => (a.doc.ordemDestaque ?? 0) - (b.doc.ordemDestaque ?? 0))
      .map((p) => p.vitrine),
    kit: todos.filter((p) => p.vitrine.noKit && p.vitrine.situacao !== "esgotado").map((p) => p.vitrine),
    categorias: categorias.docs.map((c: Categoria) => ({
      id: c.id,
      nome: c.nome,
      foto: url(c.foto),
      enquadramento: (c.enquadramento as Enquadramento | null) ?? null,
    })),
    depoimentos: depoimentos.docs.map((d: Depoimento) => ({ id: d.id, nome: d.nome, texto: d.texto, estrelas: d.estrelas })),
  };
});
