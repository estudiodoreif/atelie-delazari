import type { ProdutoDados } from "@/painel/acoes";

export type ProdutoInicial = ProdutoDados & { id: number | null; fotoUrl: string; fundoUrl: string; galeriaUrls: { id: number; url: string }[] };

/** Um produto em branco, para o formulário de novo produto. */
export const produtoVazio: ProdutoInicial = {
  id: null,
  nome: "",
  categoria: null,
  madeira: null,
  outrasMadeiras: [],
  tecnica: "feito",
  genero: "o",
  acabamento: null,
  chamada: "",
  descricao: "",
  cuidados: "",
  preco: null,
  precoPromocional: null,
  sobConsulta: false,
  situacao: "pronta",
  quantidade: null,
  prazoDias: null,
  medidas: { largura: null, altura: null, profundidade: null, diametro: null, peso: null },
  foto: null,
  galeria: [],
  destaque: false,
  ordemDestaque: null,
  fundoDestaque: null,
  noKit: true,
  publicado: true,
  fotoUrl: "",
  fundoUrl: "",
  galeriaUrls: [],
};

