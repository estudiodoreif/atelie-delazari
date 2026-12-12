import type { IconName } from "@/painel/ui/Icon";

/**
 * O guia do painel (12/12/2026): os textos das boas-vindas, dos primeiros passos e das dicas de cada tela.
 * Rascunho do estúdio para o Gustavo revisar antes de ir ao ar: frases curtas, em segunda pessoa, na fala do
 * ateliê. As dicas apontam para peças marcadas com data-tour="…" na tela; sem a peça (no celular, por
 * exemplo), a dica aparece no meio da tela.
 */

export type Guia = {
  /** Dia em que a pessoa viu (ou pulou) as boas-vindas. */
  boasVindas?: string;
  /** Primeiros passos concluídos, com o dia. */
  passos?: Partial<Record<PassoId, string>>;
  /** Dicas de tela já vistas, com o dia. */
  dicas?: Record<string, string>;
  /** A lista de primeiros passos foi dispensada no Hoje. */
  passosDispensados?: boolean;
  /** Lições lidas no Aprender, com o dia. */
  licoes?: Record<string, string>;
  /** Quanto a casa precisa por mês, em centavos (o pró-labore como meta). */
  metaCasa?: number;
};

export type Slide = { icone: IconName | "logo"; titulo: string; texto: string };

export const BOAS_VINDAS: Slide[] = [
  {
    icone: "logo",
    titulo: "Boas-vindas ao painel do ateliê",
    texto: "Aqui fica tudo o que acontece fora da bancada: a loja do site, os pedidos, os clientes e o dinheiro. Leva dois minutos para conhecer.",
  },
  {
    icone: "sell",
    titulo: "A Loja é o site",
    texto: "Cada peça tem foto, madeira, preço e situação: pronta entrega, sob encomenda ou esgotada. O que você muda aqui aparece no site em segundos.",
  },
  {
    icone: "view_kanban",
    titulo: "Do primeiro oi à entrega",
    texto: "Cada conversa do WhatsApp vira um pedido no quadro. Arraste o cartão conforme o trabalho anda: novo, orçado, confirmado, na bancada, pronto, entregue.",
  },
  {
    icone: "group",
    titulo: "Quem comprou fica guardado",
    texto: "Os clientes ficam com o WhatsApp, a cidade e tudo o que já pediram. Na próxima encomenda, é só escolher o nome.",
  },
  {
    icone: "payments",
    titulo: "O dinheiro do ateliê e o da casa",
    texto: "Pedido confirmado vira dinheiro a receber, sozinho. Você lança os gastos e o painel mostra quanto sobra este mês e nos próximos. O Aprender ensina o resto, aos poucos.",
  },
  {
    icone: "checklist",
    titulo: "Vamos configurar juntos",
    texto: "No Hoje há uma lista de primeiros passos. Cada um abre ali mesmo e leva um minuto. Dá para parar e voltar quando quiser.",
  },
];

export type PassoId = "whatsapp" | "produtos" | "pedido" | "financas" | "fixas" | "meta" | "licao";

export type Passo = { id: PassoId; titulo: string; resumo: string; minutos: number };

export const PASSOS: Passo[] = [
  { id: "whatsapp", titulo: "Conferir o WhatsApp da loja", resumo: "O número que recebe os pedidos do site.", minutos: 1 },
  { id: "produtos", titulo: "Revisar preços e situação", resumo: "O que está pronto, o que é sob encomenda, o que acabou.", minutos: 3 },
  { id: "pedido", titulo: "Anotar o primeiro pedido", resumo: "De verdade, ou um exemplo para treinar.", minutos: 2 },
  { id: "financas", titulo: "Começar as Finanças", resumo: "Com o extrato do banco ou só com o saldo de hoje.", minutos: 3 },
  { id: "fixas", titulo: "Lançar as contas de todo mês", resumo: "Aluguel, luz, internet, o imposto do ateliê.", minutos: 2 },
  { id: "meta", titulo: "Quanto a casa precisa por mês", resumo: "O valor que o ateliê tem de dar para a casa.", minutos: 1 },
  { id: "licao", titulo: "Primeira lição", resumo: "Por que separar o dinheiro do ateliê do da casa.", minutos: 3 },
];

/** As contas de todo mês sugeridas no passo "fixas": a pessoa só preenche o valor das que tem. */
export const FIXAS_SUGERIDAS: { descricao: string; categoria: string }[] = [
  { descricao: "Aluguel do ateliê", categoria: "Ferramentas e manutenção" },
  { descricao: "Luz do ateliê", categoria: "Ferramentas e manutenção" },
  { descricao: "Imposto do ateliê (DAS)", categoria: "Impostos do ateliê" },
  { descricao: "Aluguel ou condomínio da casa", categoria: "Casa e contas" },
  { descricao: "Luz e água da casa", categoria: "Casa e contas" },
  { descricao: "Internet e celular", categoria: "Casa e contas" },
];

export type PassoDaDica = { alvo?: string; titulo: string; texto: string };
export type Dica = { chave: string; passos: PassoDaDica[] };

/** Uma dica por tela, na primeira visita. A chave é o endereço; a mais longa que combina vence. */
export const DICAS: { endereco: string; nome: string; exato?: boolean; dica: Dica }[] = [
  {
    endereco: "/painel",
    nome: "Hoje",
    exato: true,
    dica: {
      chave: "hoje",
      passos: [
        { alvo: "hoje-numeros", titulo: "O dia num olhar", texto: "Pedidos atrasados, o que está na bancada, o que falta receber e o que acabou na loja. Cada número leva à sua tela." },
        { alvo: "primeiros-passos", titulo: "Seus primeiros passos", texto: "A lista que configura o painel com você. Fica aqui até terminar." },
        { alvo: "busca", titulo: "Ache qualquer coisa", texto: "A busca encontra peças, pedidos e clientes. No computador, ⌘K (ou Ctrl K) abre de qualquer tela." },
      ],
    },
  },
  {
    endereco: "/painel/loja",
    nome: "Loja",
    exato: true,
    dica: {
      chave: "loja",
      passos: [
        { alvo: "produtos-lista", titulo: "Suas peças", texto: "Toque numa peça para abrir a ficha completa: fotos, textos, medidas, madeira." },
        { alvo: "produto-situacao", titulo: "A situação, ali mesmo", texto: "Pronta entrega, sob encomenda ou esgotada. Trocou aqui, o site já mostra." },
        { alvo: "produto-no-site", titulo: "Tirar do site sem apagar", texto: "Desligue para esconder a peça da loja. Ela continua guardada para voltar quando quiser." },
        { alvo: "acao", titulo: "Peça nova", texto: "O botão de cima sempre faz a coisa principal da tela. Aqui, cadastra uma peça." },
      ],
    },
  },
  {
    endereco: "/painel/pedidos",
    nome: "Pedidos",
    exato: true,
    dica: {
      chave: "pedidos",
      passos: [
        { alvo: "quadro", titulo: "O quadro dos pedidos", texto: "Cada coluna é uma etapa. Arraste o cartão quando o trabalho andar." },
        { titulo: "Confirmou, entrou nas Finanças", texto: "Ao arrastar para Confirmado, o sinal e o restante viram dinheiro a receber nas Finanças. Você não precisa lançar de novo." },
        { alvo: "acao", titulo: "Novo pedido", texto: "Anote o pedido assim que a conversa começar, mesmo sem tudo certo. Dá para completar depois." },
      ],
    },
  },
  {
    endereco: "/painel/clientes",
    nome: "Clientes",
    exato: true,
    dica: {
      chave: "clientes",
      passos: [
        { alvo: "clientes-lista", titulo: "Seus clientes", texto: "Toque num nome para ver o WhatsApp, a cidade e todos os pedidos dele. O botão do WhatsApp abre a conversa." },
      ],
    },
  },
  {
    endereco: "/painel/dinheiro",
    nome: "Finanças: início",
    exato: true,
    dica: {
      chave: "financas",
      passos: [
        { alvo: "resumo", titulo: "Na conta hoje", texto: "O que deve estar no banco agora: o saldo do começo, mais o que entrou, menos o que saiu. Confira com o app do banco de vez em quando." },
        { alvo: "livre", titulo: "Livre para gastar", texto: "Quanto dá para gastar hoje sem deixar nenhum dos próximos 12 meses no vermelho. É o número para olhar antes de uma compra." },
        { alvo: "lancar-inicio", titulo: "Lançar escrevendo", texto: "Escreva do jeito que falaria, como “madeira 420 ontem”. O painel entende o valor, o dia e sugere a categoria." },
        { alvo: "atelie-casa", titulo: "O ateliê e a casa", texto: "O mesmo dinheiro olhado pelos dois lados: quanto o ateliê deu e quanto a casa gastou." },
      ],
    },
  },
  {
    endereco: "/painel/dinheiro/meses",
    nome: "Finanças: meses",
    dica: {
      chave: "meses",
      passos: [
        { titulo: "A planilha dos meses", texto: "Cada mês com o que entra, o que sai e a sobra, já contando o que vem pela frente: contas fixas, parcelas e pedidos a receber. Toque num mês para ver linha por linha." },
      ],
    },
  },
  {
    endereco: "/painel/dinheiro/investimentos",
    nome: "Investimentos",
    dica: {
      chave: "investimentos",
      passos: [
        { titulo: "O dinheiro que trabalha sozinho", texto: "Lance o que você já tem aplicado. O painel busca o CDI e o dólar no Banco Central todo dia e mostra quanto rendeu." },
        { titulo: "Por onde começar", texto: "Antes de investir, a reserva: uns três a seis meses de gastos da casa num lugar seguro e fácil de tirar. A lição Reserva de emergência explica." },
      ],
    },
  },
  {
    endereco: "/painel/dinheiro/categorias",
    nome: "Categorias",
    dica: {
      chave: "categorias",
      passos: [{ titulo: "Do ateliê ou da casa", texto: "Cada categoria tem um lado. Toque em Ateliê ou Casa para trocar. É assim que o Início separa os dois." }],
    },
  },
  {
    endereco: "/painel/dinheiro/aprender",
    nome: "Aprender",
    exato: true,
    dica: {
      chave: "aprender",
      passos: [{ titulo: "Aprender, aos poucos", texto: "Lições curtas sobre dinheiro de quem vive do próprio trabalho. Cada uma leva poucos minutos e termina com algo para fazer no painel." }],
    },
  },
];

export function dicaDe(pathname: string): Dica | null {
  const achadas = DICAS.filter((d) => (d.exato ? pathname === d.endereco : pathname === d.endereco || pathname.startsWith(`${d.endereco}/`)));
  achadas.sort((a, b) => b.endereco.length - a.endereco.length);
  return achadas[0]?.dica ?? null;
}

/** O evento que abre o guia de qualquer lugar (⌘K, o menu, o Hoje). */
export const ABRIR_GUIA = "painel:abrir-guia";
export type PedidoDoGuia = { tipo: "boas-vindas" } | { tipo: "dica" } | { tipo: "recomecar" } | { tipo: "passo"; passo: PassoId };
