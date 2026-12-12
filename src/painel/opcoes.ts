// As listas fixas da loja e do painel: situação de venda, técnicas, etapas do pedido, categorias do caixa.
// Dados puros, usados pelas coleções do Payload (que também rodam fora do Next, na linha de comando), pelo
// painel e pelo site, para que nenhum deles discorde de um valor ou do seu rótulo.

type Opcao = { readonly value: string; readonly label: string };

/** As opções no formato do campo `select` do Payload. */
export const comoOpcoes = (lista: readonly Opcao[]) => lista.map(({ value, label }) => ({ value, label }));

/** O rótulo de um valor, ou o próprio valor se ele não estiver na lista. */
export const rotulo = (lista: readonly Opcao[], valor: string | null | undefined) =>
  lista.find((o) => o.value === valor)?.label ?? valor ?? "";

// ——— Loja

/** Como a peça é vendida. Decide o indicador de estoque e o botão do card no site. */
export const SITUACOES = [
  { value: "pronta", label: "Pronta entrega", botao: "VERIFICAR DISPONIBILIDADE" },
  { value: "encomenda", label: "Sob encomenda", botao: "ENCOMENDAR" },
  { value: "esgotado", label: "Esgotado", botao: "AVISE-ME QUANDO VOLTAR" },
] as const;
export type Situacao = (typeof SITUACOES)[number]["value"];

/** A técnica abre a linha do card: "FEITO EM", "TORNEADA EM"… O gênero vem do produto. */
export const TECNICAS = [
  { value: "feito", label: "Feito à mão", o: "Feito em", a: "Feita em" },
  { value: "torneado", label: "Torneado", o: "Torneado em", a: "Torneada em" },
  { value: "entalhado", label: "Entalhado", o: "Entalhado em", a: "Entalhada em" },
  { value: "conjunto", label: "Conjunto", o: "Conjunto em", a: "Conjunto em" },
] as const;
export type Tecnica = (typeof TECNICAS)[number]["value"];

export const GENEROS = [
  { value: "o", label: "o (o cinzeiro, feito)" },
  { value: "a", label: "a (a tábua, feita)" },
] as const;

export const ACABAMENTOS = [
  { value: "oleo", label: "Óleo mineral" },
  { value: "cera", label: "Cera de abelha" },
  { value: "verniz", label: "Verniz" },
  { value: "natural", label: "Natural, sem acabamento" },
] as const;

// ——— Painel

/** Cada etapa é uma coluna do quadro de pedidos, nesta ordem. */
export const ETAPAS_PEDIDO = [
  { value: "novo", label: "Novo contato" },
  { value: "orcamento", label: "Orçamento enviado" },
  { value: "confirmado", label: "Confirmado" },
  { value: "producao", label: "Em produção" },
  { value: "acabamento", label: "Acabamento" },
  { value: "pronto", label: "Pronto" },
  { value: "entregue", label: "Entregue" },
  { value: "cancelado", label: "Cancelado" },
] as const;
export type EtapaPedido = (typeof ETAPAS_PEDIDO)[number]["value"];

/** Etapas em que a peça já é compromisso: contam no "a entregar" e no prazo. */
export const ETAPAS_EM_ANDAMENTO: EtapaPedido[] = ["confirmado", "producao", "acabamento", "pronto"];

export const CANAIS = [
  { value: "whatsapp", label: "WhatsApp" },
  { value: "instagram", label: "Instagram" },
  { value: "site", label: "Site" },
  { value: "feira", label: "Feira" },
  { value: "indicacao", label: "Indicação" },
  { value: "outro", label: "Outro" },
] as const;

export const FORMAS_PAGAMENTO = [
  { value: "pix", label: "Pix" },
  { value: "cartao", label: "Cartão" },
  { value: "dinheiro", label: "Dinheiro" },
  { value: "transferencia", label: "Transferência" },
] as const;

export const ENTREGAS = [
  { value: "retirada", label: "Retirada no ateliê" },
  { value: "correios", label: "Correios" },
  { value: "transportadora", label: "Transportadora" },
  { value: "em-maos", label: "Entrega em mãos" },
] as const;

export const TIPOS_LANCAMENTO = [
  { value: "entrada", label: "Entrada" },
  { value: "saida", label: "Saída" },
] as const;
export type TipoLancamento = (typeof TIPOS_LANCAMENTO)[number]["value"];

export const CATEGORIAS_CAIXA = [
  { value: "venda", label: "Venda", tipo: "entrada" },
  { value: "sinal", label: "Sinal", tipo: "entrada" },
  { value: "outra-entrada", label: "Outra entrada", tipo: "entrada" },
  { value: "madeira", label: "Madeira e insumos", tipo: "saida" },
  { value: "ferramentas", label: "Ferramentas", tipo: "saida" },
  { value: "acabamento", label: "Acabamento", tipo: "saida" },
  { value: "embalagem", label: "Embalagem", tipo: "saida" },
  { value: "frete", label: "Frete", tipo: "saida" },
  { value: "taxas", label: "Taxas", tipo: "saida" },
  { value: "marketing", label: "Marketing", tipo: "saida" },
  { value: "outra-saida", label: "Outra saída", tipo: "saida" },
] as const;

export const ORIGENS_CLIENTE = CANAIS;

export const PAPEIS = [
  { value: "estudio", label: "Estúdio (tudo, inclusive o /admin)" },
  { value: "dono", label: "Dono (o painel)" },
] as const;
export type Papel = (typeof PAPEIS)[number]["value"];
