export type Produto = {
  nome: string;
  material: string;
  preco: string;
  foto: string;
};

/** Catálogo de peças disponíveis — até 12 itens na seção. */
export const CATALOGO: Produto[] = [
  {
    nome: "Cinzeiro",
    material: "FEITO EM MADEIRA ÂMBAR",
    preco: "R$ 79,90",
    foto: "/images/p-cinzeiro.webp",
  },
  {
    nome: "Jogo Porta-Copos",
    material: "CONJUNTO EM MADEIRA DE PINHEIRO",
    preco: "R$ 119,90",
    foto: "/images/p-porta-copos.webp",
  },
  {
    nome: "Fruteira",
    material: "FEITO EM MADEIRA MEL",
    preco: "R$ 289,90",
    foto: "/images/p-fruteira.webp",
  },
  {
    nome: "Tábua de Queijos",
    material: "FEITA EM MADEIRA DE NOGUEIRA",
    preco: "R$ 159,90",
    foto: "/images/p-tabua-queijos.webp",
  },
  {
    nome: "Bowl Fundo",
    material: "TORNEADO EM MADEIRA MEL",
    preco: "R$ 139,90",
    foto: "/images/p-bowl.webp",
  },
  {
    nome: "Prato Raso",
    material: "FEITO EM MADEIRA ÂMBAR",
    preco: "R$ 94,90",
    foto: "/images/p-prato-raso.webp",
  },
  {
    nome: "Concha",
    material: "ENTALHADA EM MADEIRA DE PINHEIRO",
    preco: "R$ 59,90",
    foto: "/images/p-concha.webp",
  },
  {
    nome: "Saleiro com Tampa",
    material: "FEITO EM MADEIRA CLARA",
    preco: "R$ 89,90",
    foto: "/images/p-saleiro.webp",
  },
  {
    nome: "Bandeja de Servir",
    material: "FEITA EM MADEIRA DE CARVALHO",
    preco: "R$ 189,90",
    foto: "/images/p-bandeja.webp",
  },
  {
    nome: "Porta-Guardanapos",
    material: "FEITO EM MADEIRA MEL",
    preco: "R$ 69,90",
    foto: "/images/p-porta-guardanapos.webp",
  },
  {
    nome: "Caixa com Tampa Deslizante",
    material: "FEITA EM MADEIRA DE NOGUEIRA",
    preco: "R$ 219,90",
    foto: "/images/p-caixa.webp",
  },
  {
    nome: "Castiçal",
    material: "TORNEADO EM MADEIRA ÂMBAR",
    preco: "R$ 74,90",
    foto: "/images/p-castical.webp",
  },
];

/** Peças em destaque no banner da home. */
export const DESTAQUES: (Produto & { fundo: string })[] = [
  {
    nome: "Jogo de Pratos",
    material: "MADEIRA ÂMBAR",
    preco: "R$ 219,90",
    foto: "/images/p-jogo-pratos.webp",
    fundo: "/images/banner-1.webp",
  },
  {
    nome: "Bandeja de Servir",
    material: "MADEIRA DE CARVALHO",
    preco: "R$ 189,90",
    foto: "/images/p-bandeja.webp",
    fundo: "/images/banner-2.webp",
  },
  {
    nome: "Saleiro com Tampa",
    material: "MADEIRA CLARA",
    preco: "R$ 89,90",
    foto: "/images/p-saleiro.webp",
    fundo: "/images/banner-3.webp",
  },
];
