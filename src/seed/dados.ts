// O conteúdo do protótipo, como estava no código até a loja ganhar o CMS (dezembro de 2026).
// Preços em centavos. A técnica e o gênero reproduzem a linha do card de antes ("FEITA EM MADEIRA DE
// NOGUEIRA"); o mapa de categorias é o do PLANO-PAINEL-ADMIN.md, §7.1, para o Delazari revisar no painel.

export const madeiras = [
  { slug: "ambar", nome: "Âmbar", frase: "madeira âmbar", tom: "#b06a35" },
  { slug: "mel", nome: "Mel", frase: "madeira mel", tom: "#c9924f" },
  { slug: "pinheiro", nome: "Pinheiro", frase: "madeira de pinheiro", tom: "#dcbb88" },
  { slug: "nogueira", nome: "Nogueira", frase: "madeira de nogueira", tom: "#5b3a24" },
  { slug: "carvalho", nome: "Carvalho", frase: "madeira de carvalho", tom: "#a37b4c" },
  { slug: "clara", nome: "Clara", frase: "madeira clara", tom: "#e6d2ad" },
];

export const categorias = [
  { slug: "porta-copo", nome: "PORTA-COPO", arquivo: "cat-porta-copo.webp", enquadramento: { foto: { w: 193.038, h: 258.544, x: 31.133, y: 54.392 } } },
  {
    slug: "fruteiras",
    nome: "FRUTEIRAS",
    arquivo: "cat-fruteiras.webp",
    enquadramento: { foto: { w: 252.604, h: 333.264, x: 30.415, y: 40.247 }, giro: { w: 244.174, h: 327.019, transform: "rotate(-1.49deg)" } },
  },
  {
    slug: "tabuas",
    nome: "TÁBUAS",
    arquivo: "cat-tabuas.webp",
    enquadramento: {
      foto: { w: 240.805, h: 302.008, x: 7.984, y: 27.111 },
      giro: { w: 207.826, h: 278.339, transform: "scaleY(-1) rotate(-172.86deg)" },
    },
  },
  { slug: "utensilios", nome: "UTENSÍLIOS", arquivo: "cat-utensilios.webp", enquadramento: { foto: { w: 243.671, h: 326.266, x: 16.772, y: 20.589 } } },
];

type Produto = {
  slug: string;
  nome: string;
  preco: number;
  madeira: string;
  categoria: string;
  tecnica: "feito" | "torneado" | "entalhado" | "conjunto";
  genero: "o" | "a";
  arquivo: string;
  fundo?: string;
  ordemDestaque?: number;
  situacao: "pronta" | "encomenda" | "esgotado";
};

const p = (slug: string, nome: string, preco: number, madeira: string, categoria: string, tecnica: Produto["tecnica"], genero: Produto["genero"], arquivo: string, extra: Partial<Produto> = {}): Produto => ({
  slug, nome, preco, madeira, categoria, tecnica, genero, arquivo, situacao: "pronta", ...extra,
});

export const produtos: Produto[] = [
  p("cinzeiro", "Cinzeiro", 7990, "ambar", "utensilios", "feito", "o", "p-cinzeiro.webp"),
  p("jogo-porta-copos", "Jogo Porta-Copos", 11990, "pinheiro", "porta-copo", "conjunto", "o", "p-porta-copos.webp"),
  p("fruteira", "Fruteira", 28990, "mel", "fruteiras", "feito", "o", "p-fruteira.webp"),
  p("tabua-de-queijos", "Tábua de Queijos", 15990, "nogueira", "tabuas", "feito", "a", "p-tabua-queijos.webp"),
  p("bowl-fundo", "Bowl Fundo", 13990, "mel", "fruteiras", "torneado", "o", "p-bowl.webp"),
  p("prato-raso", "Prato Raso", 9490, "ambar", "utensilios", "feito", "o", "p-prato-raso.webp"),
  p("concha", "Concha", 5990, "pinheiro", "utensilios", "entalhado", "a", "p-concha.webp"),
  p("saleiro-com-tampa", "Saleiro com Tampa", 8990, "clara", "utensilios", "feito", "o", "p-saleiro.webp", { fundo: "banner-3.webp", ordemDestaque: 3 }),
  p("bandeja-de-servir", "Bandeja de Servir", 18990, "carvalho", "tabuas", "feito", "a", "p-bandeja.webp", { fundo: "banner-2.webp", ordemDestaque: 2 }),
  p("porta-guardanapos", "Porta-Guardanapos", 6990, "mel", "utensilios", "feito", "o", "p-porta-guardanapos.webp"),
  p("caixa-com-tampa-deslizante", "Caixa com Tampa Deslizante", 21990, "nogueira", "utensilios", "feito", "a", "p-caixa.webp"),
  p("castical", "Castiçal", 7490, "ambar", "utensilios", "torneado", "o", "p-castical.webp"),
  // Estava só no banner de destaques, fora do catálogo. Agora é um produto como os outros.
  p("jogo-de-pratos", "Jogo de Pratos", 21990, "ambar", "utensilios", "conjunto", "o", "p-jogo-pratos.webp", { fundo: "banner-1.webp", ordemDestaque: 1 }),
];

export const depoimentos = [
  { nome: "Marina Beckhauser", estrelas: 5, texto: "Peças de extrema qualidade. Duradouras e com acabamento e refino cuidadosos, recomendo!" },
  { nome: "Ricardo Hoffmann", estrelas: 5, texto: "Encomendei um jogo de tábuas para presente. A madeira é linda e o cuidado no acabamento impressiona." },
  { nome: "Juliana Prado", estrelas: 5, texto: "Uso a fruteira todos os dias há mais de um ano e ela continua como nova. Vale cada centavo." },
  { nome: "André Kretzer", estrelas: 5, texto: "Atendimento atencioso do começo ao fim e a peça chegou antes do prazo. Já virei cliente de casa." },
];

export const loja = {
  whatsapp: "5547991869689",
  telefone: "(47) 99186-9689",
  email: "ateliedelazari@gmail.com",
  instagram: "https://www.instagram.com/atelie.delazari",
  facebook: "https://facebook.com/ateliedelazari",
  kitMinimo: 3,
  kitTexto: "Desconto especial na compra de 3 ou mais produtos.",
  msgGeral: "Olá! Gostaria de saber mais sobre as peças do Atêlie Delazari.",
  msgPronta: 'Olá! Gostaria de verificar a disponibilidade da peça "{produto}" em {madeira} ({preco}) do Atêlie Delazari.',
  msgEncomenda: 'Olá! Gostaria de encomendar a peça "{produto}" ({preco}) do Atêlie Delazari. O prazo de produção é de {prazo}?',
  msgEsgotado: 'Olá! A peça "{produto}" do Atêlie Delazari está esgotada. Pode me avisar quando voltar?',
  msgDestaque: 'Olá! Tenho interesse no produto "{produto}" do Atêlie Delazari.',
  msgKit: "Olá! Montei um kit personalizado no site do Atêlie Delazari com estas peças:\n\n{lista}{desconto}\n\nPoderia me passar o valor?",
  msgKitVazio: "Olá! Gostaria de montar um kit personalizado com as peças do Atêlie Delazari.",
  msgKitDesconto: "\n\nComo escolhi {minimo} ou mais peças, gostaria de saber sobre o desconto especial.",
};
