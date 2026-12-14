import "server-only";
import config from "@payload-config";
import { getPayload } from "payload";
import { cache } from "react";
import type { Categoria, Depoimento, Madeira, Midia, Produto } from "@/payload-types";
import {
  formatarPreco,
  linhaDoCard,
  precoDoCard,
  precoEmCentavos,
  rotuloDoAcabamento,
  type Enquadramento,
  type MadeiraVitrine,
  type ProdutoDetalhe,
  type ProdutoVitrine,
  type Vitrine,
} from "@/lib/loja";
import { TECNICAS } from "@/painel/opcoes";

// As leituras da home. Pela Local API do Payload (sem HTTP), que ignora as regras de acesso: por isso
// cada consulta filtra o que está no ar (publicado, ativa, ativo) ela mesma.

const url = (m: number | Midia | null | undefined) => (m && typeof m === "object" ? (m.url ?? "") : "");
const madeiraDe = (m: number | Madeira | null | undefined): MadeiraVitrine | null =>
  m && typeof m === "object" ? { id: m.id, nome: m.nome, tom: m.tom ?? null } : null;
const idDe = (r: number | { id: number } | null | undefined) => (r == null ? null : typeof r === "object" ? r.id : r);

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
    categoria: typeof p.categoria === "object" && p.categoria ? ((p.categoria as Categoria).slug ?? null) : null,
    madeiras: [idDe(p.madeira), ...(p.outrasMadeiras ?? []).map(idDe)].filter((id): id is number => id != null),
    precoCentavos: precoEmCentavos(p),
    fotoExtra: url((p.galeria ?? [])[0]) || null,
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
    madeiras: madeirasNoAr(produtos.docs),
    categorias: categorias.docs.map((c: Categoria) => ({
      id: c.id,
      slug: c.slug ?? String(c.id),
      nome: c.nome,
      foto: url(c.foto),
      enquadramento: (c.enquadramento as Enquadramento | null) ?? null,
    })),
    depoimentos: depoimentos.docs.map((d: Depoimento) => ({ id: d.id, nome: d.nome, texto: d.texto, estrelas: d.estrelas })),
  };
});

/** As madeiras que aparecem em alguma peça no ar (a da foto ou "também faço em"), ativas, na ordem do painel. */
function madeirasNoAr(produtos: Produto[]) {
  const vistas = new Map<number, Madeira>();
  for (const p of produtos) {
    for (const m of [p.madeira, ...(p.outrasMadeiras ?? [])]) {
      if (m && typeof m === "object" && m.ativa !== false) vistas.set(m.id, m);
    }
  }
  return [...vistas.values()].sort((a, b) => (a.ordem ?? 0) - (b.ordem ?? 0)).map((m) => madeiraDe(m)!);
}

/** As medidas preenchidas, numa linha ("40 × 22 × 2 cm", largura × profundidade × altura; "Ø 25 cm") e o peso. */
function medidasDe(m: Produto["medidas"]) {
  if (!m) return [];
  const n = (v: number) => v.toLocaleString("pt-BR");
  const linhas: { rotulo: string; valor: string }[] = [];
  const lados = [m.largura, m.profundidade, m.altura].filter((v): v is number => Boolean(v));
  const partes = [lados.length ? `${lados.map(n).join(" × ")} cm` : "", m.diametro ? `Ø ${n(m.diametro)} cm` : ""].filter(Boolean);
  if (partes.length) linhas.push({ rotulo: "Medidas", valor: partes.join(" · ") });
  if (m.peso) linhas.push({ rotulo: "Peso", valor: m.peso >= 1000 ? `${n(m.peso / 1000)} kg` : `${m.peso} g` });
  return linhas;
}

/** Os slugs das peças no ar, para gerar as páginas no build. */
export const getSlugsDosProdutos = cache(async () => {
  const payload = await getPayload({ config });
  const { docs } = await payload.find({ collection: "produtos", where: { publicado: { equals: true } }, depth: 0, pagination: false, select: { slug: true } });
  return docs.map((p) => p.slug).filter((s): s is string => Boolean(s));
});

/** Uma peça no ar, inteira, para a página dela. Null se não existe ou não está publicada. */
export const getProduto = cache(async (slug: string): Promise<ProdutoDetalhe | null> => {
  const payload = await getPayload({ config });
  const { docs } = await payload.find({
    collection: "produtos",
    where: { and: [{ slug: { equals: slug } }, { publicado: { equals: true } }] },
    depth: 1,
    limit: 1,
  });
  const p = docs[0];
  if (!p) return null;
  const categoria = typeof p.categoria === "object" && p.categoria ? (p.categoria as Categoria) : null;
  const fotos = [p.foto, ...(p.galeria ?? [])]
    .filter((m): m is Midia => Boolean(m) && typeof m === "object" && Boolean((m as Midia).url))
    .map((m) => ({ src: m.url ?? "", alt: m.alt || p.nome }));
  const promocao = !p.sobConsulta && p.preco != null && p.precoPromocional != null && p.precoPromocional < p.preco;
  return {
    ...produtoVitrine(p),
    fotos,
    descricao: p.descricao?.trim() ?? "",
    cuidados: p.cuidados?.trim() ?? "",
    categoriaNome: categoria?.ativa === false ? null : (categoria?.nome ?? null),
    precoCheio: promocao ? formatarPreco(p.preco!) : null,
    acabamento: rotuloDoAcabamento(p.acabamento),
    madeiraDaFoto: madeiraDe(p.madeira),
    outrasMadeiras: (p.outrasMadeiras ?? []).map(madeiraDe).filter((m): m is MadeiraVitrine => m != null && m.id !== idDe(p.madeira)),
    medidas: medidasDe(p.medidas),
    tecnica: p.tecnica && p.tecnica !== "feito" ? (TECNICAS.find((t) => t.value === p.tecnica)?.label ?? null) : null,
    sobreMadeira:
      typeof p.madeira === "object" && p.madeira?.descricao?.trim() ? { nome: p.madeira.nome, texto: p.madeira.descricao.trim() } : null,
  };
});
