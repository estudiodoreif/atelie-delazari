import type { IconName } from "@/painel/ui/Icon";

/**
 * Aprender (12/12/2026): lições curtas de dinheiro para quem vive do próprio ofício. Rascunho do estúdio para o
 * Gustavo revisar. Educação geral, não recomendação de investimento: cada lição termina com algo para fazer no
 * painel, e as de investimento lembram de conversar com um contador ou planejador antes de decisões grandes.
 */

export type Secao = { titulo?: string; paragrafos: string[]; lista?: string[] };
export type Licao = {
  id: string;
  titulo: string;
  resumo: string;
  minutos: number;
  icone: IconName;
  secoes: Secao[];
  acao: { rotulo: string; href: string };
};

export const LICOES: Licao[] = [
  {
    id: "separar",
    titulo: "Dois bolsos, uma conta",
    resumo: "Por que olhar separado o dinheiro do ateliê e o da casa, mesmo quando tudo cai no mesmo banco.",
    minutos: 3,
    icone: "account_balance_wallet",
    secoes: [
      {
        paragrafos: [
          "Quem trabalha por conta costuma ter uma conta só: entra o pagamento da tábua, sai o mercado, entra o sinal, sai a madeira. No fim do mês sobra (ou falta) um número, e ninguém sabe dizer de onde veio.",
          "O problema não é a conta ser uma só. É o olhar misturado. Misturado, não dá para saber se o ateliê se paga.",
        ],
      },
      {
        titulo: "O que é de cada lado",
        paragrafos: ["Uma regra simples: se o gasto existe por causa das peças, é do ateliê. Se existiria mesmo sem o ateliê, é da casa."],
        lista: [
          "Do ateliê: madeira, lixa, óleo, ferramenta, manutenção da máquina, frete, embalagem, o imposto do ateliê, a divulgação.",
          "Da casa: mercado, aluguel e contas de casa, escola, saúde, lazer.",
          "Na dúvida (a luz de quem trabalha em casa, por exemplo), divida por um palpite honesto e siga sempre igual.",
        ],
      },
      {
        titulo: "O que você descobre",
        paragrafos: [
          "Com os dois lados separados, o Início das Finanças mostra três números: quanto entrou no ateliê, quanto o ateliê gastou e quanto a casa gastou. Daí saem as respostas que importam: o ateliê se paga? Quanto ele consegue pagar para a casa? O preço das peças está certo?",
        ],
      },
    ],
    acao: { rotulo: "Conferir o lado das categorias", href: "/painel/dinheiro/categorias" },
  },
  {
    id: "pro-labore",
    titulo: "O salário que o ateliê te paga",
    resumo: "Pró-labore: um valor fixo por mês para a casa, em vez de tirar quando precisa.",
    minutos: 3,
    icone: "payments",
    secoes: [
      {
        paragrafos: [
          "Tirar dinheiro do ateliê quando a casa aperta parece natural, mas deixa os dois no escuro: o ateliê nunca sabe quanto custa você, e a casa nunca sabe quanto vai ter.",
          "O pró-labore é o contrário: um valor combinado, todo mês, como um salário. O ateliê se organiza para pagar; a casa se organiza para viver com ele.",
        ],
      },
      {
        titulo: "Como chegar no número",
        lista: [
          "Some o que a casa gasta num mês comum (o painel mostra em A casa gastou).",
          "Compare com o que o ateliê deu nos últimos três meses. Se der para pagar, essa é a meta.",
          "Se não der, a meta ainda vale: ela diz quanto as peças precisam render. A lição de preço mostra como.",
        ],
        paragrafos: [],
      },
      {
        titulo: "E o que sobrar?",
        paragrafos: [
          "Mês bom não é aumento automático. O que passar da meta fica no ateliê para os meses fracos (toda produção tem sazonalidade) e, quando a reserva estiver cheia, vira investimento.",
        ],
      },
    ],
    acao: { rotulo: "Definir a meta da casa", href: "/painel#primeiros-passos" },
  },
  {
    id: "reserva",
    titulo: "Reserva de emergência",
    resumo: "O colchão que segura um mês sem pedido, uma ferramenta quebrada ou um susto de saúde.",
    minutos: 3,
    icone: "savings",
    secoes: [
      {
        paragrafos: [
          "Quem vive de encomenda tem meses cheios e meses vazios. A reserva é o que deixa atravessar os vazios sem cartão parcelado e sem aceitar trabalho com preço ruim por aperto.",
        ],
      },
      {
        titulo: "Quanto",
        paragrafos: [
          "Uma referência comum é de três a seis meses dos gastos da casa. Para quem tem renda que varia, mais perto de seis. Parece muito: começa com um mês, depois dois. O importante é o hábito.",
        ],
      },
      {
        titulo: "Onde",
        paragrafos: [
          "Num lugar seguro e que se tira no mesmo dia, rendendo perto de 100% do CDI: o Tesouro Selic ou um CDB de liquidez diária de banco grande são exemplos usados para isso. Reserva não é para buscar o maior rendimento: é para estar lá quando precisar.",
        ],
      },
    ],
    acao: { rotulo: "Cadastrar a reserva em Investimentos", href: "/painel/dinheiro/investimentos" },
  },
  {
    id: "preco",
    titulo: "Quanto cobrar por uma peça",
    resumo: "Material, horas, os custos do ateliê e a margem: a conta que separa ofício de prejuízo.",
    minutos: 4,
    icone: "calculate",
    secoes: [
      {
        paragrafos: [
          "O erro mais comum de quem faz à mão é cobrar o material e um pouco a mais. A peça carrega muito mais: as horas na bancada, a lixa que acaba, a luz, a ferramenta que um dia quebra, o imposto, a taxa da maquininha.",
        ],
      },
      {
        titulo: "A conta, em quatro partes",
        lista: [
          "Material: a madeira e o que vai na peça (óleo, cera, ferragem, embalagem).",
          "Mão de obra: as horas da peça vezes o valor da sua hora. O valor da hora sai da meta da casa mais os custos fixos do ateliê, divididos pelas horas de bancada do mês.",
          "Margem: o que fica para o ateliê crescer e aguentar os meses fracos. Entre 20% e 40% é comum em produção artesanal.",
          "Taxas e impostos: a maquininha e o imposto saem do preço final, então entram por dentro da conta, não por cima.",
        ],
        paragrafos: [],
      },
      {
        titulo: "E se o preço der alto demais?",
        paragrafos: [
          "Às vezes a conta mostra um preço que parece alto. Antes de baixar, veja o que dá para mudar: menos horas (um gabarito, uma etapa em lote), menos perda de madeira, um modelo mais simples na mesma linha. Baixar o preço sem mudar nada é pagar para trabalhar.",
        ],
      },
    ],
    acao: { rotulo: "Abrir a calculadora de preço", href: "/painel/loja/preco" },
  },
  {
    id: "cartao",
    titulo: "Cartão de crédito sem susto",
    resumo: "Como o cartão empurra gastos para frente, e como o painel mostra isso antes.",
    minutos: 3,
    icone: "credit_card",
    secoes: [
      {
        paragrafos: [
          "O cartão não é dinheiro a mais: é o dinheiro do mês que vem, gasto hoje. Parcelar espalha a compra por vários meses, e cada parcela ocupa um pedaço de um mês que ainda nem chegou.",
        ],
      },
      {
        titulo: "Três cuidados",
        lista: [
          "Pague a fatura inteira. Os juros do rotativo estão entre os mais altos do país.",
          "Antes de parcelar, olhe os próximos meses nas Finanças: o painel já mostra cada parcela onde ela vai cair.",
          "Compra do ateliê no cartão continua sendo do ateliê: escolha a categoria certa, mesmo no cartão pessoal.",
        ],
        paragrafos: [],
      },
      {
        titulo: "O Simular",
        paragrafos: ["Em Finanças, o Simular mostra o que acontece com os próximos meses se você fizer uma compra, à vista ou parcelada, sem lançar nada de verdade."],
      },
    ],
    acao: { rotulo: "Ver os cartões", href: "/painel/dinheiro/cartoes" },
  },
  {
    id: "investir",
    titulo: "O primeiro investimento",
    resumo: "CDI, Tesouro Selic, CDB: o básico para o dinheiro parado começar a render.",
    minutos: 4,
    icone: "trending_up",
    secoes: [
      {
        paragrafos: [
          "Dinheiro parado na conta corrente perde para a inflação. Investir, no começo, não é ação nem moeda estrangeira: é tirar a reserva da conta e pôr num lugar seguro que rende todo dia.",
        ],
      },
      {
        titulo: "Três palavras",
        lista: [
          "CDI: a taxa que os bancos usam entre si, quase igual à Selic. É a régua da renda fixa: um investimento que paga 100% do CDI acompanha essa taxa.",
          "Tesouro Selic: um título do governo, considerado o investimento mais seguro do país, que se resgata em um dia útil.",
          "CDB: um empréstimo que você faz ao banco. Até R$ 250 mil por banco são cobertos pelo FGC, uma garantia caso o banco quebre.",
        ],
        paragrafos: [],
      },
      {
        titulo: "Na ordem",
        paragrafos: [
          "Primeiro a reserva. Depois, o que tiver prazo (uma máquina nova daqui a um ano, por exemplo) num investimento com vencimento perto dessa data. Para decisões maiores, uma conversa com um contador ou um planejador financeiro vale o tempo. Esta lição é educação, não recomendação.",
        ],
      },
    ],
    acao: { rotulo: "Abrir Investimentos", href: "/painel/dinheiro/investimentos" },
  },
];

export const licaoDe = (id: string) => LICOES.find((l) => l.id === id) ?? null;
