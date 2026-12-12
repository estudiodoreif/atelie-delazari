import type { IconName } from "@/painel/ui/Icon";

/**
 * A marca e os módulos do painel. É a costura do white label: o núcleo em src/painel/ui veio do /studio
 * do Gustavo (gustavo-reif) com os mesmos nomes de arquivo, e tudo o que é deste cliente mora aqui. Para o
 * próximo cliente, troca-se este arquivo (e as telas dos módulos dele), não o núcleo.
 */

export type LugarId = "hoje" | "loja" | "pedidos" | "clientes" | "dinheiro";

/** O ícone de duas camadas de cada lugar (PlaceIcon.tsx). */
export type PlaceIconName = "hoje" | "loja" | "pedidos" | "clientes" | "caixa";

export type Secao = {
  label: string;
  href: string;
  icon: IconName;
  // "G e depois esta letra" vai para lá, de qualquer tela.
  key?: string;
  // Começa um grupo de abas (um fio antes).
  group?: string;
  // Não é aba: só a busca e o atalho G chegam lá.
  hidden?: boolean;
};

export type Lugar = {
  id: LugarId;
  label: string;
  icon: PlaceIconName;
  home: string;
  // O botão cheio da barra do topo e do meio das abas do celular (também a tecla N).
  action: { label: string; icon: IconName; href: string };
  secoes: Secao[];
};

export const PAINEL = {
  /** Onde o painel mora no site. */
  base: "/painel",
  marca: {
    nome: "Atêlie Delazari",
    produto: "Painel",
    // Na barra lateral e no login: o escudo (quadrado) e, ao lado, o nome por extenso.
    logo: "/images/logo-mark.svg",
    // O logo inverte no tema escuro (o escudo é preto).
    logoInverteNoEscuro: true,
    iniciais: "AD",
  },
  /**
   * As cores da marca, por cima dos tokens do núcleo (painel.css). Do manual: papel #f7f6f4, tinta
   * #141311, grafite #3a3936; o destaque é o tom âmbar das peças.
   */
  cores: {
    claro: {
      "--app": "#f7f6f4",
      "--sidebar": "#f7f6f4",
      "--foreground": "#141311",
      "--ink-soft": "#5d5b56",
      "--ink-faint": "#77746e",
      "--line": "#e4e2de",
      "--line-soft": "#ebe9e5",
      "--panel": "#f4f2ef",
      "--hover": "#efede9",
      "--accent": "#8a5a2b",
      "--accent-soft": "rgba(138, 90, 43, 0.1)",
      "--ico-solid-1": "#5a4532",
      "--ico-solid-2": "#141311",
    },
    escuro: {
      "--accent": "#d39a5f",
      "--accent-soft": "rgba(211, 154, 95, 0.16)",
    },
  },
  lugares: [
    {
      id: "hoje",
      label: "Hoje",
      icon: "hoje",
      home: "/painel",
      action: { label: "Novo pedido", icon: "add", href: "/painel/pedidos/novo" },
      secoes: [{ label: "Hoje", href: "/painel", icon: "light_mode", key: "h" }],
    },
    {
      id: "loja",
      label: "Loja",
      icon: "loja",
      home: "/painel/loja",
      action: { label: "Novo produto", icon: "add", href: "/painel/loja/novo" },
      secoes: [
        { label: "Produtos", href: "/painel/loja", icon: "grid_view", key: "l" },
        { label: "Categorias", href: "/painel/loja/categorias", icon: "sell", key: "t" },
        { label: "Madeiras", href: "/painel/loja/madeiras", icon: "donut_large", key: "m" },
        { label: "Depoimentos", href: "/painel/loja/depoimentos", icon: "chat", key: "d" },
        { label: "Configurações", href: "/painel/loja/configuracoes", icon: "tune", key: "o" },
        { label: "Calcular preço", href: "/painel/loja/preco", icon: "calculate", key: "r" },
        { label: "Imagens do site", href: "/painel/loja/imagens", icon: "photo_camera", key: "j" },
        { label: "Página de links", href: "/painel/loja/links", icon: "link", key: "k" },
        { label: "Tratar fotos", href: "/painel/loja/fotos", icon: "edit", key: "u" },
      ],
    },
    {
      id: "pedidos",
      label: "Pedidos",
      icon: "pedidos",
      home: "/painel/pedidos",
      action: { label: "Novo pedido", icon: "add", href: "/painel/pedidos/novo" },
      secoes: [
        { label: "Quadro", href: "/painel/pedidos", icon: "view_kanban", key: "p" },
        { label: "Lista", href: "/painel/pedidos/lista", icon: "view_list", key: "s" },
      ],
    },
    {
      id: "clientes",
      label: "Clientes",
      icon: "clientes",
      home: "/painel/clientes",
      action: { label: "Novo cliente", icon: "add", href: "/painel/clientes/novo" },
      secoes: [{ label: "Clientes", href: "/painel/clientes", icon: "group", key: "c" }],
    },
    // Finanças (12/12/2026): o Dinheiro do studio (o motor do Planej), com o ateliê e a casa num lugar só.
    // O botão Lançar abre o painel ali mesmo (AMBIENTE_ACTION); o endereço é só o caminho de quem vem de fora.
    {
      id: "dinheiro",
      label: "Finanças",
      icon: "caixa",
      home: "/painel/dinheiro",
      action: { label: "Lançar", icon: "add", href: "/painel/dinheiro?lancar=1" },
      secoes: [
        { label: "Visão geral", href: "/painel/dinheiro", icon: "home", key: "f" },
        { label: "Meses", href: "/painel/dinheiro/meses", icon: "calendar_month", key: "e" },
        { label: "Cartões", href: "/painel/dinheiro/cartoes", icon: "credit_card", key: "a" },
        { label: "Investimentos", href: "/painel/dinheiro/investimentos", icon: "trending_up", key: "i" },
        { label: "Contas fixas", href: "/painel/dinheiro/fixas", icon: "repeat", key: "x" },
        { label: "Recebimentos do ateliê", href: "/painel/dinheiro/pj", icon: "payments" },
        { label: "Categorias", href: "/painel/dinheiro/categorias", icon: "sell" },
        { label: "Aprender", href: "/painel/dinheiro/aprender", icon: "description", key: "b", group: "Educação" },
        { label: "Buscar lançamentos", href: "/painel/dinheiro/buscar", icon: "search", hidden: true },
        { label: "Conferir", href: "/painel/dinheiro/conferir", icon: "fact_check", hidden: true },
        { label: "Simular", href: "/painel/dinheiro/simular", icon: "calculate", hidden: true },
        { label: "Conta e dados", href: "/painel/dinheiro/dados", icon: "tune", hidden: true },
      ],
    },
  ] satisfies Lugar[],
};

/** As cores da marca como CSS, para o layout do painel pôr no <head>. */
export function cssDaMarca() {
  const bloco = (vars: Record<string, string>) =>
    Object.entries(vars)
      .map(([k, v]) => `${k}:${v};`)
      .join("");
  return `:root{${bloco(PAINEL.cores.claro)}}:root[data-theme="dark"]{${bloco(PAINEL.cores.escuro)}}`;
}
