/**
 * Carga inicial da loja: `npm run seed`. Traz para o banco o que estava fixo no código do protótipo
 * (lib/produtos.ts, Categorias.tsx, lib/depoimentos.ts e lib/site.ts) e sobe as fotos de public/images.
 *
 * Pode rodar de novo: fotos são achadas pelo nome do arquivo e o resto pelo slug; o que existe é
 * atualizado, o que falta é criado. Atenção: volta esses registros ao conteúdo daqui, por cima do que
 * tiver sido editado no painel. Depois do lançamento, não rode contra a produção.
 *
 * No build do Vercel (`npm run ci`) roda com SEED_SE_VAZIO=1: só carrega num banco novo, sem nenhum
 * usuário e nenhum produto. Depois que a conta do estúdio existe, nunca mais roda lá.
 */
import path from "node:path";
import config from "@payload-config";
import { getPayload } from "payload";
import { categorias, depoimentos, loja, madeiras, produtos } from "./dados";

const IMAGENS = path.resolve(process.cwd(), "public/images");
const payload = await getPayload({ config });

if (process.env.SEED_SE_VAZIO === "1") {
  const [usuarios, itens] = await Promise.all([payload.count({ collection: "usuarios" }), payload.count({ collection: "produtos" })]);
  if (usuarios.totalDocs || itens.totalDocs) {
    console.log("Carga pulada: o banco já tem conteúdo.");
    process.exit(0);
  }
}

// Fora do banco local, as fotos precisam ir para o Vercel Blob; sem o token elas iriam para um disco que some.
const local = /@(localhost|127\.0\.0\.1)[:/]/.test(process.env.DATABASE_URL ?? "");
if (!local && !process.env.BLOB_READ_WRITE_TOKEN) {
  console.error("Falta o BLOB_READ_WRITE_TOKEN: ligue o Blob ao projeto no Vercel antes da carga.");
  process.exit(1);
}

async function foto(arquivo: string, alt = "") {
  const { docs } = await payload.find({ collection: "midia", where: { filename: { equals: arquivo } }, limit: 1, depth: 0 });
  if (docs[0]) return docs[0].id;
  const doc = await payload.create({ collection: "midia", data: { alt }, filePath: path.join(IMAGENS, arquivo) });
  return doc.id;
}

type Colecao = "madeiras" | "categorias" | "produtos";
async function salvar(collection: Colecao, slug: string, data: Record<string, unknown>) {
  const { docs } = await payload.find({ collection, where: { slug: { equals: slug } }, limit: 1, depth: 0 });
  const doc = docs[0]
    ? await payload.update({ collection, id: docs[0].id, data: { ...data, slug } as never })
    : await payload.create({ collection, data: { ...data, slug } as never });
  return doc.id;
}

const idMadeira = new Map<string, number>();
for (const [i, m] of madeiras.entries()) idMadeira.set(m.slug, await salvar("madeiras", m.slug, { ...m, ordem: i + 1, ativa: true }));

const idCategoria = new Map<string, number>();
for (const [i, c] of categorias.entries()) {
  idCategoria.set(
    c.slug,
    await salvar("categorias", c.slug, { nome: c.nome, foto: await foto(c.arquivo, c.nome), enquadramento: c.enquadramento, ordem: i + 1, ativa: true }),
  );
}

for (const [i, p] of produtos.entries()) {
  const { arquivo, fundo, madeira, categoria, slug, ...resto } = p;
  await salvar("produtos", slug, {
    ...resto,
    madeira: idMadeira.get(madeira),
    categoria: idCategoria.get(categoria),
    foto: await foto(arquivo, p.nome),
    fundoDestaque: fundo ? await foto(fundo) : null,
    destaque: Boolean(fundo),
    ordem: i + 1,
    publicado: true,
  });
}

// Depoimentos não têm slug: a carga só cria os que ainda não existem (pelo nome).
for (const [i, d] of depoimentos.entries()) {
  const { totalDocs } = await payload.count({ collection: "depoimentos", where: { nome: { equals: d.nome } } });
  if (!totalDocs) await payload.create({ collection: "depoimentos", data: { ...d, ordem: i + 1, ativo: true } });
}

await payload.updateGlobal({ slug: "loja", data: loja });

console.log(`Carga feita: ${madeiras.length} madeiras, ${categorias.length} categorias, ${produtos.length} produtos, ${depoimentos.length} depoimentos.`);
process.exit(0);
