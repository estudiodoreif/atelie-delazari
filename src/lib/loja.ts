import type { Situacao } from "@/painel/opcoes";
import { ACABAMENTOS, SITUACOES, TECNICAS } from "@/painel/opcoes";

// O que a home recebe do CMS, já no formato das seções, e as regras puras (preço, linha do card,
// mensagens do WhatsApp). Sem acesso ao banco: roda no servidor e no navegador.

export type ProdutoVitrine = {
  id: number;
  slug: string;
  nome: string;
  /** A linha do card: "FEITO EM MADEIRA ÂMBAR". */
  chamada: string;
  /** A madeira sozinha, para o banner de destaques: "MADEIRA ÂMBAR". */
  madeira: string;
  preco: string;
  foto: string;
  fundo: string | null;
  situacao: Situacao;
  /** "15 dias", só nas peças sob encomenda. */
  prazo: string | null;
  noKit: boolean;
  /** Catálogo (14/12/2026): o slug da categoria, para filtrar. */
  categoria: string | null;
  /** A madeira da foto e as de "também faço em", para o filtro de madeira. */
  madeiras: number[];
  /** O preço que vale (promocional, se houver), em centavos; null em "sob consulta". Para ordenar. */
  precoCentavos: number | null;
  /** A primeira foto de "Mais fotos", que aparece ao passar o mouse no card do catálogo. */
  fotoExtra: string | null;
};

export type MadeiraVitrine = { id: number; nome: string; tom: string | null };

/** A página de uma peça: o card e o resto do cadastro. */
export type ProdutoDetalhe = ProdutoVitrine & {
  fotos: { src: string; alt: string }[];
  descricao: string;
  cuidados: string;
  categoriaNome: string | null;
  /** O preço cheio, riscado, quando há promoção. */
  precoCheio: string | null;
  acabamento: string | null;
  madeiraDaFoto: MadeiraVitrine | null;
  outrasMadeiras: MadeiraVitrine[];
  medidas: { rotulo: string; valor: string }[];
  /** "Torneado", "Entalhado"; nada em "Feito à mão" (já é o padrão). */
  tecnica: string | null;
  /** O texto da madeira da foto, do cadastro de madeiras. */
  sobreMadeira: { nome: string; texto: string } | null;
};

export type CategoriaVitrine = {
  id: number;
  slug: string;
  nome: string;
  foto: string;
  enquadramento: Enquadramento | null;
};

export type Enquadramento = {
  foto: { w: number; h: number; x: number; y: number };
  giro?: { w: number; h: number; transform: string };
};

export type DepoimentoVitrine = { id: number; nome: string; texto: string; estrelas: number };

export type LojaVitrine = {
  whatsapp: string;
  telefone: string;
  email: string;
  instagram: string;
  facebook: string;
  kitMinimo: number;
  kitTexto: string;
  mensagens: Record<"geral" | "pronta" | "encomenda" | "esgotado" | "destaque" | "kit" | "kitVazio" | "kitDesconto", string>;
};

export type Vitrine = {
  loja: LojaVitrine;
  catalogo: ProdutoVitrine[];
  destaques: ProdutoVitrine[];
  kit: ProdutoVitrine[];
  categorias: CategoriaVitrine[];
  depoimentos: DepoimentoVitrine[];
  /** As madeiras de alguma peça no ar, na ordem do painel. */
  madeiras: MadeiraVitrine[];
};

/** 7990 → "R$ 79,90"; 128990 → "R$ 1.289,90". Um formatador só, para o card e para a mensagem. */
export function formatarPreco(centavos: number) {
  const [inteiro, decimal] = (centavos / 100).toFixed(2).split(".");
  return `R$ ${inteiro.replace(/\B(?=(\d{3})+(?!\d))/g, ".")},${decimal}`;
}

/** O preço que o card mostra: o promocional quando houver, "Sob consulta" quando não houver preço. */
export function precoDoCard(p: { preco?: number | null; precoPromocional?: number | null; sobConsulta?: boolean | null }) {
  if (p.sobConsulta || p.preco == null) return "Sob consulta";
  return formatarPreco(p.precoPromocional ?? p.preco);
}

/** "FEITA EM MADEIRA DE NOGUEIRA", a partir da técnica, do gênero do nome e da madeira. */
export function linhaDoCard(tecnica: string | null | undefined, genero: string | null | undefined, frase: string) {
  const t = TECNICAS.find((x) => x.value === tecnica) ?? TECNICAS[0];
  return `${genero === "a" ? t.a : t.o} ${frase}`.toUpperCase();
}

export const rotuloDoAcabamento = (valor: string | null | undefined) => ACABAMENTOS.find((a) => a.value === valor)?.label ?? null;

/** O preço que vale, em centavos (o promocional, se houver); null quando é sob consulta. */
export function precoEmCentavos(p: { preco?: number | null; precoPromocional?: number | null; sobConsulta?: boolean | null }) {
  if (p.sobConsulta || p.preco == null) return null;
  return p.precoPromocional ?? p.preco;
}

export const botaoDaSituacao = (situacao: Situacao) => SITUACOES.find((s) => s.value === situacao)?.botao ?? SITUACOES[0].botao;
export const rotuloDaSituacao = (situacao: Situacao) => SITUACOES.find((s) => s.value === situacao)?.label ?? "";

// ——— WhatsApp

const preencher = (modelo: string, valores: Record<string, string>) =>
  modelo.replace(/\{(\w+)\}/g, (marca, chave: string) => valores[chave] ?? marca);

const link = (loja: LojaVitrine, texto: string) => `https://wa.me/${loja.whatsapp}?text=${encodeURIComponent(texto)}`;

/** A dúvida sobre uma peça, na página dela: texto fixo, fora das mensagens do painel. */
export const whatsappDuvida = (loja: LojaVitrine, produto: string) => link(loja, `Olá! Tenho uma dúvida sobre a peça ${produto}.`);

/** O link geral (menu, hero, rodapé) ou, com um produto, o de interesse nele (destaques). */
export function whatsappLink(loja: LojaVitrine, produto?: string) {
  return link(loja, produto ? preencher(loja.mensagens.destaque, { produto }) : loja.mensagens.geral);
}

/** O botão do card do catálogo: a mensagem depende da situação da peça. */
export function whatsappPeca(loja: LojaVitrine, p: ProdutoVitrine) {
  const modelo = loja.mensagens[p.situacao];
  return link(loja, preencher(modelo, { produto: p.nome, madeira: p.madeira.toLowerCase(), preco: p.preco, prazo: p.prazo ?? "" }));
}

/** O kit personalizado montado pelo cliente. */
export function whatsappKit(loja: LojaVitrine, itens: { nome: string }[]) {
  if (itens.length === 0) return link(loja, loja.mensagens.kitVazio);
  const lista = itens.map((p) => `• ${p.nome}`).join("\n");
  const minimo = String(loja.kitMinimo);
  const desconto = itens.length >= loja.kitMinimo ? preencher(loja.mensagens.kitDesconto, { minimo }) : "";
  return link(loja, preencher(loja.mensagens.kit, { lista, desconto, minimo }));
}
