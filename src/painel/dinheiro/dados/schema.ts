import { sql } from "drizzle-orm";
import { bigint, boolean, check, date, doublePrecision, index, integer, pgSchema, primaryKey, smallint, text, timestamp, uniqueIndex } from "drizzle-orm/pg-core";

// Dinheiro (23/11/2026): the tables of Planej (produto-financeiro), brought into the studio's database as
// they are, in a Postgres schema of their own ("dinheiro"). Payload only pushes and migrates "public", so it
// never touches them; the migration 20261123_210000_dinheiro creates them. Login, usage log, feedback,
// waiting list and reminders stay in Planej: the studio has its own sign-in.
//
// Rules of the database (Planej, stack, section 4):
// - money in whole cents (bigint), never decimal;
// - a month is the text "AAAA-MM", checked;
// - balances are never stored: the engine works them out from these tables;
// - every data table has usuario_id.

export const dinheiro = pgSchema("dinheiro");

const id = () => text("id").primaryKey().$defaultFn(() => crypto.randomUUID());
const centavos = (nome: string) => bigint(nome, { mode: "number" });
const mes = (nome: string) => text(nome);
const criadoEm = () => timestamp("criado_em", { withTimezone: true }).notNull().defaultNow();
const atualizadoEm = () =>
  timestamp("atualizado_em", { withTimezone: true }).notNull().defaultNow().$onUpdate(() => new Date());
const formatoMes = (coluna: string) => sql.raw(`${coluna} ~ '^[0-9]{4}-(0[1-9]|1[0-2])$'`);

/** Who the row belongs to: the studio user's id, as text. No foreign key: the users live in Payload's schema. */
const usuarioId = () => text("usuario_id").notNull();

export const formaPagamento = dinheiro.enum("forma_pagamento", ["fixa", "debito", "cartao"]);
export const situacaoDespesa = dinheiro.enum("situacao_despesa", ["prevista", "paga"]);
export const situacaoReceita = dinheiro.enum("situacao_receita", ["prevista", "recebida"]);
export const tipoReceita = dinheiro.enum("tipo_receita", ["salario", "outras", "resgate"]);

/** Uma conta corrente por usuário no MVP (planejamento, 9.18). */
export const conta = dinheiro.table(
  "conta",
  {
    usuarioId: usuarioId().primaryKey(),
    nome: text("nome").notNull(),
    saldoInicial: centavos("saldo_inicial").notNull(),
    mesInicio: mes("mes_inicio").notNull(),
    /** Primeiro uso (T11) concluído: saldo, cartões, contas fixas e provisões. */
    primeiroUsoConcluido: boolean("primeiro_uso_concluido").notNull().default(false),
    /** Tour guiado (P20) já visto. */
    tourVisto: boolean("tour_visto").notNull().default(false),
    criadoEm: criadoEm(),
    atualizadoEm: atualizadoEm(),
  },
  () => [check("conta_mes_inicio", formatoMes("mes_inicio"))],
);

export const cartao = dinheiro.table(
  "cartao",
  {
    id: id(),
    usuarioId: usuarioId(),
    nome: text("nome").notNull(),
    /** Dia em que a fatura fecha: compras até esse dia entram na fatura que vence a seguir (C1). */
    diaFechamento: smallint("dia_fechamento"),
    diaVencimento: smallint("dia_vencimento"),
    arquivado: boolean("arquivado").notNull().default(false),
    criadoEm: criadoEm(),
  },
  (t) => [
    index("cartao_usuario_idx").on(t.usuarioId),
    check("cartao_dia", sql`${t.diaVencimento} is null or ${t.diaVencimento} between 1 and 31`),
    check("cartao_fechamento", sql`${t.diaFechamento} is null or ${t.diaFechamento} between 1 and 31`),
  ],
);

export const categoria = dinheiro.table(
  "categoria",
  {
    id: id(),
    usuarioId: usuarioId(),
    nome: text("nome").notNull(),
    oculta: boolean("oculta").notNull().default(false),
    /** Posição fixa na paleta categórica (1 a 8). Sem cor, aparece em cinza. A cor segue a categoria, nunca a ordem. */
    cor: smallint("cor"),
    /** Do ateliê ou da casa (12/12/2026): o Início mostra os dois lados do mesmo dinheiro. */
    lado: text("lado", { enum: ["casa", "atelie"] }).notNull().default("casa"),
  },
  (t) => [uniqueIndex("categoria_usuario_nome").on(t.usuarioId, t.nome)],
);

/** Moldes de provisão (RM32). */
export const provisao = dinheiro.table(
  "provisao",
  {
    id: id(),
    usuarioId: usuarioId(),
    nome: text("nome").notNull(),
    estimado: centavos("estimado").notNull(),
    mesInicio: mes("mes_inicio").notNull(),
    mesFim: mes("mes_fim"),
    /** Onde o gasto vai sair: conta (fixa/débito) ou um cartão. No cartão, o mês é o da fatura. */
    forma: formaPagamento("forma").notNull().default("debito"),
    cartaoId: text("cartao_id").references(() => cartao.id, { onDelete: "restrict" }),
    categoriaId: text("categoria_id").references(() => categoria.id, { onDelete: "set null" }),
    criadoEm: criadoEm(),
  },
  (t) => [
    index("provisao_usuario_idx").on(t.usuarioId),
    check("provisao_cartao", sql`(${t.forma} = 'cartao') = (${t.cartaoId} is not null)`),
    check("provisao_mes_inicio", formatoMes("mes_inicio")),
    check("provisao_mes_fim", sql`mes_fim is null or ${formatoMes("mes_fim")}`),
  ],
);

export const provisaoExcecao = dinheiro.table(
  "provisao_excecao",
  {
    provisaoId: text("provisao_id")
      .notNull()
      .references(() => provisao.id, { onDelete: "cascade" }),
    mes: mes("mes").notNull(),
    estimado: centavos("estimado"),
    removida: boolean("removida").notNull().default(false),
    /** Fatura paga ou mês resolvido: a sobra deixa de contar no saldo. */
    encerrada: boolean("encerrada").notNull().default(false),
  },
  (t) => [primaryKey({ columns: [t.provisaoId, t.mes] }), check("provisao_excecao_mes", formatoMes("mes"))],
);

/** Despesa avulsa. No cartão, `mes` é o mês da fatura (RM10). */
export const lancamento = dinheiro.table(
  "lancamento",
  {
    id: id(),
    usuarioId: usuarioId(),
    descricao: text("descricao").notNull(),
    valor: centavos("valor").notNull(),
    mes: mes("mes").notNull(),
    forma: formaPagamento("forma").notNull(),
    cartaoId: text("cartao_id").references(() => cartao.id, { onDelete: "restrict" }),
    situacao: situacaoDespesa("situacao").notNull().default("prevista"),
    estorno: boolean("estorno").notNull().default(false),
    categoriaId: text("categoria_id").references(() => categoria.id, { onDelete: "set null" }),
    provisaoId: text("provisao_id").references(() => provisao.id, { onDelete: "set null" }),
    provisaoMes: mes("provisao_mes"),
    jaNoSaldoInicial: boolean("ja_no_saldo_inicial").notNull().default(false),
    data: date("data"),
    observacao: text("observacao"),
    /** Posição escolhida pelo usuário dentro do bloco do mês. Sem valor, vale a ordem de criação. */
    ordem: integer("ordem"),
    criadoEm: criadoEm(),
    atualizadoEm: atualizadoEm(),
  },
  (t) => [
    index("lancamento_usuario_mes_idx").on(t.usuarioId, t.mes),
    check("lancamento_mes", formatoMes("mes")),
    check("lancamento_cartao", sql`(${t.forma} = 'cartao') = (${t.cartaoId} is not null)`),
    check("lancamento_provisao", sql`(${t.provisaoId} is null) = (${t.provisaoMes} is null)`),
  ],
);

export const receita = dinheiro.table(
  "receita",
  {
    id: id(),
    usuarioId: usuarioId(),
    tipo: tipoReceita("tipo").notNull(),
    descricao: text("descricao"),
    valor: centavos("valor").notNull(),
    mes: mes("mes").notNull(),
    situacao: situacaoReceita("situacao").notNull().default("prevista"),
    criadoEm: criadoEm(),
    atualizadoEm: atualizadoEm(),
  },
  (t) => [index("receita_usuario_mes_idx").on(t.usuarioId, t.mes), check("receita_mes", formatoMes("mes"))],
);

export const recebimentoPJ = dinheiro.table(
  "recebimento_pj",
  {
    id: id(),
    usuarioId: usuarioId(),
    descricao: text("descricao").notNull(),
    valor: centavos("valor").notNull(),
    mes: mes("mes").notNull(),
    situacao: situacaoReceita("situacao").notNull().default("prevista"),
    criadoEm: criadoEm(),
    /** Do pedido (12/12/2026): o sinal ou o restante de um pedido do painel, e quando vence. */
    pedidoId: integer("pedido_id"),
    parte: text("parte", { enum: ["sinal", "restante"] }),
    vencimento: date("vencimento"),
  },
  (t) => [index("recebimento_pj_usuario_idx").on(t.usuarioId), check("recebimento_pj_mes", formatoMes("mes"))],
);

/** Molde de recorrente (RM17 a RM22). Despesa tem forma; receita tem tipo. */
export const recorrente = dinheiro.table(
  "recorrente",
  {
    id: id(),
    usuarioId: usuarioId(),
    natureza: text("natureza", { enum: ["despesa", "receita"] }).notNull(),
    descricao: text("descricao").notNull(),
    valor: centavos("valor").notNull(),
    mesInicio: mes("mes_inicio").notNull(),
    mesFim: mes("mes_fim"),
    forma: formaPagamento("forma"),
    cartaoId: text("cartao_id").references(() => cartao.id, { onDelete: "restrict" }),
    tipoReceita: tipoReceita("tipo_receita"),
    categoriaId: text("categoria_id").references(() => categoria.id, { onDelete: "set null" }),
    diaVencimento: smallint("dia_vencimento"),
    criadoEm: criadoEm(),
  },
  (t) => [
    index("recorrente_usuario_idx").on(t.usuarioId),
    check("recorrente_mes_inicio", formatoMes("mes_inicio")),
    check(
      "recorrente_natureza",
      sql`(${t.natureza} = 'despesa' and ${t.forma} is not null and ${t.tipoReceita} is null)
       or (${t.natureza} = 'receita' and ${t.forma} is null and ${t.tipoReceita} is not null)`,
    ),
  ],
);

export const recorrenteExcecao = dinheiro.table(
  "recorrente_excecao",
  {
    recorrenteId: text("recorrente_id")
      .notNull()
      .references(() => recorrente.id, { onDelete: "cascade" }),
    mes: mes("mes").notNull(),
    valor: centavos("valor"),
    removida: boolean("removida").notNull().default(false),
    situacao: text("situacao", { enum: ["prevista", "paga", "recebida"] }),
    jaNoSaldoInicial: boolean("ja_no_saldo_inicial").notNull().default(false),
  },
  (t) => [primaryKey({ columns: [t.recorrenteId, t.mes] }), check("recorrente_excecao_mes", formatoMes("mes"))],
);

export const compraParcelada = dinheiro.table(
  "compra_parcelada",
  {
    id: id(),
    usuarioId: usuarioId(),
    descricao: text("descricao").notNull(),
    cartaoId: text("cartao_id")
      .notNull()
      .references(() => cartao.id, { onDelete: "restrict" }),
    categoriaId: text("categoria_id").references(() => categoria.id, { onDelete: "set null" }),
    /** Data da compra (AAAA-MM-DD), para filtros por período. Compras antigas ficam sem. */
    data: date("data"),
    criadoEm: criadoEm(),
  },
  (t) => [index("compra_parcelada_usuario_idx").on(t.usuarioId)],
);

/** Parcelas gravadas como linhas (stack, regra 6). */
export const parcela = dinheiro.table(
  "parcela",
  {
    compraId: text("compra_id")
      .notNull()
      .references(() => compraParcelada.id, { onDelete: "cascade" }),
    numero: smallint("numero").notNull(),
    total: smallint("total").notNull(),
    mes: mes("mes").notNull(),
    valor: centavos("valor").notNull(),
    situacao: situacaoDespesa("situacao").notNull().default("prevista"),
    provisaoId: text("provisao_id").references(() => provisao.id, { onDelete: "set null" }),
    provisaoMes: mes("provisao_mes"),
    jaNoSaldoInicial: boolean("ja_no_saldo_inicial").notNull().default(false),
    /** Posição escolhida pelo usuário dentro do bloco do mês, junto com as compras avulsas. */
    ordem: integer("ordem"),
  },
  (t) => [primaryKey({ columns: [t.compraId, t.numero] }), check("parcela_mes", formatoMes("mes"))],
);

export const ajuste = dinheiro.table(
  "ajuste",
  {
    id: id(),
    usuarioId: usuarioId(),
    mes: mes("mes").notNull(),
    valor: centavos("valor").notNull(),
    motivo: text("motivo").notNull(),
    criadoEm: criadoEm(),
  },
  (t) => [
    index("ajuste_usuario_idx").on(t.usuarioId),
    check("ajuste_mes", formatoMes("mes")),
    check("ajuste_motivo", sql`length(trim(${t.motivo})) > 0`),
  ],
);

export const conferencia = dinheiro.table(
  "conferencia",
  {
    id: id(),
    usuarioId: usuarioId(),
    mes: mes("mes").notNull(),
    saldoBanco: centavos("saldo_banco").notNull(),
    saldoEsperado: centavos("saldo_esperado").notNull(),
    data: date("data").notNull(),
    criadoEm: criadoEm(),
  },
  (t) => [index("conferencia_usuario_idx").on(t.usuarioId), check("conferencia_mes", formatoMes("mes"))],
);

// ---------- Investimentos (29/11/2026) ----------
// The Gustavo asked to follow his CDB and the dollars he started buying. Values are never stored: the engine
// (motor/investimentos.ts) works them out from the movements and the Banco Central's daily series.

/** Um investimento: renda fixa que rende uma parte do CDI (o CDB), ou dólares. */
export const investimento = dinheiro.table(
  "investimento",
  {
    id: id(),
    usuarioId: usuarioId(),
    nome: text("nome").notNull(),
    tipo: text("tipo", { enum: ["cdi", "dolar"] }).notNull(),
    /** Quanto do CDI rende, em centésimos de ponto: 10200 é 102% do CDI. Só na renda fixa. */
    percentualCdi: integer("percentual_cdi"),
    vencimento: date("vencimento"),
    /** Onde está: "C6", "Wise"... Só para exibir. */
    instituicao: text("instituicao"),
    arquivado: boolean("arquivado").notNull().default(false),
    criadoEm: criadoEm(),
  },
  (t) => [
    index("investimento_usuario_idx").on(t.usuarioId),
    check("investimento_tipo", sql`${t.tipo} in ('cdi', 'dolar')`),
    check("investimento_percentual", sql`(${t.tipo} = 'cdi') = (${t.percentualCdi} is not null)`),
  ],
);

/**
 * Aplicação, resgate ou acerto. `valor` é sempre em reais: o que foi aplicado ou resgatado (no dólar, o que a compra
 * custou ou a venda rendeu, com taxas e IOF) e, no acerto da renda fixa, o saldo bruto real nesse dia. `quantidade` só
 * existe no dólar: centavos de dólar comprados, vendidos ou, no acerto, que há. Quando o dinheiro saiu da conta ou
 * voltou para ela, o lançamento ou a receita ficam ligados aqui.
 */
export const movimentoInvestimento = dinheiro.table(
  "movimento_investimento",
  {
    id: id(),
    usuarioId: usuarioId(),
    investimentoId: text("investimento_id")
      .notNull()
      .references(() => investimento.id, { onDelete: "cascade" }),
    tipo: text("tipo", { enum: ["aplicacao", "resgate", "acerto"] }).notNull(),
    data: date("data").notNull(),
    valor: centavos("valor").notNull(),
    quantidade: centavos("quantidade"),
    lancamentoId: text("lancamento_id").references(() => lancamento.id, { onDelete: "set null" }),
    receitaId: text("receita_id").references(() => receita.id, { onDelete: "set null" }),
    criadoEm: criadoEm(),
  },
  (t) => [
    index("movimento_investimento_usuario_idx").on(t.usuarioId, t.investimentoId),
    uniqueIndex("movimento_investimento_lancamento").on(t.lancamentoId),
    uniqueIndex("movimento_investimento_receita").on(t.receitaId),
    check("movimento_investimento_tipo", sql`${t.tipo} in ('aplicacao', 'resgate', 'acerto')`),
    check("movimento_investimento_valor", sql`${t.valor} >= 0 and (${t.quantidade} is null or ${t.quantidade} >= 0)`),
  ],
);

/**
 * As séries diárias do Banco Central, guardadas para não pedir de novo: o CDI (SGS 12, % ao dia) e o dólar (SGS 1,
 * venda). Dado público, igual para todos: a única tabela sem usuario_id.
 */
export const indice = dinheiro.table(
  "indice",
  {
    serie: text("serie", { enum: ["cdi", "dolar"] }).notNull(),
    data: date("data").notNull(),
    valor: doublePrecision("valor").notNull(),
  },
  (t) => [primaryKey({ columns: [t.serie, t.data] })],
);

/** Quando cada série foi conferida no Banco Central pela última vez, para não perguntar a cada tela aberta. */
export const indiceVerificacao = dinheiro.table("indice_verificacao", {
  serie: text("serie").primaryKey(),
  verificadoEm: timestamp("verificado_em", { withTimezone: true }).notNull(),
  /** O dia mais antigo já pedido (sem dado em fim de semana e feriado, a série pode começar depois). */
  cobertoDesde: date("coberto_desde").notNull(),
});
