export type Depoimento = {
  nome: string;
  texto: string;
  estrelas: number;
};

export const DEPOIMENTOS: Depoimento[] = [
  {
    nome: "Marina Beckhauser",
    texto:
      "Peças de extrema qualidade. Duradouras e com acabamento e refino cuidadosos, recomendo!",
    estrelas: 5,
  },
  {
    nome: "Ricardo Hoffmann",
    texto:
      "Encomendei um jogo de tábuas para presente. A madeira é linda e o cuidado no acabamento impressiona.",
    estrelas: 5,
  },
  {
    nome: "Juliana Prado",
    texto:
      "Uso a fruteira todos os dias há mais de um ano e ela continua como nova. Vale cada centavo.",
    estrelas: 5,
  },
  {
    nome: "André Kretzer",
    texto:
      "Atendimento atencioso do começo ao fim e a peça chegou antes do prazo. Já virei cliente de casa.",
    estrelas: 5,
  },
];
