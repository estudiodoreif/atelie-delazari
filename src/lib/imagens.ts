// As imagens do site (12/12/2026): o que o dono troca pelo painel (Loja › Imagens do site). Um módulo comum:
// o painel (navegador) e o site (servidor) usam os dois. A leitura do CMS fica em src/lib/imagens-cms.ts.
// Logos e elementos gráficos (escudo, selo, assinatura) ficam fixos: são a identidade feita pelo estúdio.

export type ImagemDoSite = {
  /** A enviada pelo painel (id e endereço) ou uma das fotos originais do site (fixa). */
  imagemId: number | null;
  imagemUrl: string;
  fixa: string;
  alt: string;
};

export type SecaoId = "topo" | "faixa" | "orbita" | "galeria";

export type ImagensDoSite = Record<SecaoId, ImagemDoSite[]>;

const fixa = (src: string, alt = ""): ImagemDoSite => ({ imagemId: null, imagemUrl: "", fixa: src, alt });

export const srcDa = (i: Pick<ImagemDoSite, "imagemUrl" | "fixa">) => i.imagemUrl || i.fixa;

/** As fotos com que o site foi entregue. */
export const IMAGENS_PADRAO: ImagensDoSite = {
  topo: [
    fixa("/images/o-4.webp", "Bowl em madeira clara"),
    fixa("/images/p-fruteira.webp", "Fruteira em madeira mel"),
    fixa("/images/p-tabua-queijos.webp", "Tábua de queijos"),
    fixa("/images/p-saleiro.webp", "Saleiro com tampa"),
    fixa("/images/p-cinzeiro.webp", "Cinzeiro em madeira âmbar"),
  ],
  faixa: [fixa("/images/parallax-mesa.webp", "Mesa de piquenique com tábua, bowls e pratos de madeira Delazari")],
  orbita: Array.from({ length: 10 }, (_, i) => fixa(`/images/o-${i + 1}.webp`)),
  galeria: ["g-1", "g-3", "g-2", "g-7", "g-4", "g-8", "g-6", "g-5"].map((g) => fixa(`/images/${g}.webp`)),
};

/** Os oito recortes da galeria, na ordem: cada espaço tem proporção própria (é o formato orgânico da faixa). */
export const MOLDES_DA_GALERIA = [
  { w: 398, h: 252 },
  { w: 286, h: 196 },
  { w: 268, h: 356 },
  { w: 466, h: 268 },
  { w: 252, h: 330 },
  { w: 288, h: 288 },
  { w: 300, h: 396 },
  { w: 372, h: 232 },
];

/** O que o painel mostra de cada seção: onde aparece, o formato e os limites. */
export const SECOES: { id: SecaoId; titulo: string; onde: string; formato: string; recortada: boolean; min: number; max: number; fixos?: boolean }[] = [
  {
    id: "topo",
    titulo: "Peças do topo",
    onde: "Abrem o site, uma de cada vez sobre o escudo, trocando a cada 5 segundos.",
    formato: "A peça recortada, fundo transparente (PNG ou WebP), quadrada ou quase.",
    recortada: true,
    min: 1,
    max: 8,
  },
  {
    id: "faixa",
    titulo: "Foto da faixa",
    onde: "A foto grande que sobe por cima do topo no primeiro rolar da página.",
    formato: "Foto de ambiente, deitada, com pelo menos 1920 px de largura.",
    recortada: false,
    min: 1,
    max: 1,
  },
  {
    id: "orbita",
    titulo: "Peças da órbita",
    onde: "Giram em volta do manifesto (\"Somos Delazari\") e na abertura do site, enquanto carrega.",
    formato: "Peças recortadas, fundo transparente. Entre 6 e 12 fica bonito.",
    recortada: true,
    min: 3,
    max: 12,
  },
  {
    id: "galeria",
    titulo: "Galeria dos clientes",
    onde: "A faixa de fotos que corre junto dos depoimentos. Cada espaço tem um formato.",
    formato: "Fotos das peças em uso, nas casas dos clientes. O corte se ajusta ao espaço.",
    recortada: false,
    min: 8,
    max: 8,
    fixos: true,
  },
];
