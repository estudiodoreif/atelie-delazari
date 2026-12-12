import { MigrateDownArgs, MigrateUpArgs, sql } from '@payloadcms/db-postgres'

// Dinheiro (23/11/2026): Planej's tables in a Postgres schema of their own, "dinheiro", outside Payload's
// "public" (src/studio/dinheiro/dados/schema.ts). Written by hand from that schema with drizzle-kit, since
// Payload's migrate:create only sees its collections. Only creates; touches nothing that exists.

export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
CREATE SCHEMA "dinheiro";

CREATE TYPE "dinheiro"."forma_pagamento" AS ENUM('fixa', 'debito', 'cartao');
CREATE TYPE "dinheiro"."situacao_despesa" AS ENUM('prevista', 'paga');
CREATE TYPE "dinheiro"."situacao_receita" AS ENUM('prevista', 'recebida');
CREATE TYPE "dinheiro"."tipo_receita" AS ENUM('salario', 'outras', 'resgate');
CREATE TABLE "dinheiro"."ajuste" (
	"id" text PRIMARY KEY NOT NULL,
	"usuario_id" text NOT NULL,
	"mes" text NOT NULL,
	"valor" bigint NOT NULL,
	"motivo" text NOT NULL,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "ajuste_mes" CHECK (mes ~ '^[0-9]{4}-(0[1-9]|1[0-2])$'),
	CONSTRAINT "ajuste_motivo" CHECK (length(trim("dinheiro"."ajuste"."motivo")) > 0)
);

CREATE TABLE "dinheiro"."cartao" (
	"id" text PRIMARY KEY NOT NULL,
	"usuario_id" text NOT NULL,
	"nome" text NOT NULL,
	"dia_fechamento" smallint,
	"dia_vencimento" smallint,
	"arquivado" boolean DEFAULT false NOT NULL,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "cartao_dia" CHECK ("dinheiro"."cartao"."dia_vencimento" is null or "dinheiro"."cartao"."dia_vencimento" between 1 and 31),
	CONSTRAINT "cartao_fechamento" CHECK ("dinheiro"."cartao"."dia_fechamento" is null or "dinheiro"."cartao"."dia_fechamento" between 1 and 31)
);

CREATE TABLE "dinheiro"."categoria" (
	"id" text PRIMARY KEY NOT NULL,
	"usuario_id" text NOT NULL,
	"nome" text NOT NULL,
	"oculta" boolean DEFAULT false NOT NULL,
	"cor" smallint
);

CREATE TABLE "dinheiro"."compra_parcelada" (
	"id" text PRIMARY KEY NOT NULL,
	"usuario_id" text NOT NULL,
	"descricao" text NOT NULL,
	"cartao_id" text NOT NULL,
	"categoria_id" text,
	"data" date,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE "dinheiro"."conferencia" (
	"id" text PRIMARY KEY NOT NULL,
	"usuario_id" text NOT NULL,
	"mes" text NOT NULL,
	"saldo_banco" bigint NOT NULL,
	"saldo_esperado" bigint NOT NULL,
	"data" date NOT NULL,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "conferencia_mes" CHECK (mes ~ '^[0-9]{4}-(0[1-9]|1[0-2])$')
);

CREATE TABLE "dinheiro"."conta" (
	"usuario_id" text PRIMARY KEY NOT NULL,
	"nome" text NOT NULL,
	"saldo_inicial" bigint NOT NULL,
	"mes_inicio" text NOT NULL,
	"primeiro_uso_concluido" boolean DEFAULT false NOT NULL,
	"tour_visto" boolean DEFAULT false NOT NULL,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "conta_mes_inicio" CHECK (mes_inicio ~ '^[0-9]{4}-(0[1-9]|1[0-2])$')
);

CREATE TABLE "dinheiro"."lancamento" (
	"id" text PRIMARY KEY NOT NULL,
	"usuario_id" text NOT NULL,
	"descricao" text NOT NULL,
	"valor" bigint NOT NULL,
	"mes" text NOT NULL,
	"forma" "dinheiro"."forma_pagamento" NOT NULL,
	"cartao_id" text,
	"situacao" "dinheiro"."situacao_despesa" DEFAULT 'prevista' NOT NULL,
	"estorno" boolean DEFAULT false NOT NULL,
	"categoria_id" text,
	"provisao_id" text,
	"provisao_mes" text,
	"ja_no_saldo_inicial" boolean DEFAULT false NOT NULL,
	"data" date,
	"observacao" text,
	"ordem" integer,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "lancamento_mes" CHECK (mes ~ '^[0-9]{4}-(0[1-9]|1[0-2])$'),
	CONSTRAINT "lancamento_cartao" CHECK (("dinheiro"."lancamento"."forma" = 'cartao') = ("dinheiro"."lancamento"."cartao_id" is not null)),
	CONSTRAINT "lancamento_provisao" CHECK (("dinheiro"."lancamento"."provisao_id" is null) = ("dinheiro"."lancamento"."provisao_mes" is null))
);

CREATE TABLE "dinheiro"."parcela" (
	"compra_id" text NOT NULL,
	"numero" smallint NOT NULL,
	"total" smallint NOT NULL,
	"mes" text NOT NULL,
	"valor" bigint NOT NULL,
	"situacao" "dinheiro"."situacao_despesa" DEFAULT 'prevista' NOT NULL,
	"provisao_id" text,
	"provisao_mes" text,
	"ja_no_saldo_inicial" boolean DEFAULT false NOT NULL,
	"ordem" integer,
	CONSTRAINT "parcela_compra_id_numero_pk" PRIMARY KEY("compra_id","numero"),
	CONSTRAINT "parcela_mes" CHECK (mes ~ '^[0-9]{4}-(0[1-9]|1[0-2])$')
);

CREATE TABLE "dinheiro"."provisao" (
	"id" text PRIMARY KEY NOT NULL,
	"usuario_id" text NOT NULL,
	"nome" text NOT NULL,
	"estimado" bigint NOT NULL,
	"mes_inicio" text NOT NULL,
	"mes_fim" text,
	"forma" "dinheiro"."forma_pagamento" DEFAULT 'debito' NOT NULL,
	"cartao_id" text,
	"categoria_id" text,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "provisao_cartao" CHECK (("dinheiro"."provisao"."forma" = 'cartao') = ("dinheiro"."provisao"."cartao_id" is not null)),
	CONSTRAINT "provisao_mes_inicio" CHECK (mes_inicio ~ '^[0-9]{4}-(0[1-9]|1[0-2])$'),
	CONSTRAINT "provisao_mes_fim" CHECK (mes_fim is null or mes_fim ~ '^[0-9]{4}-(0[1-9]|1[0-2])$')
);

CREATE TABLE "dinheiro"."provisao_excecao" (
	"provisao_id" text NOT NULL,
	"mes" text NOT NULL,
	"estimado" bigint,
	"removida" boolean DEFAULT false NOT NULL,
	"encerrada" boolean DEFAULT false NOT NULL,
	CONSTRAINT "provisao_excecao_provisao_id_mes_pk" PRIMARY KEY("provisao_id","mes"),
	CONSTRAINT "provisao_excecao_mes" CHECK (mes ~ '^[0-9]{4}-(0[1-9]|1[0-2])$')
);

CREATE TABLE "dinheiro"."recebimento_pj" (
	"id" text PRIMARY KEY NOT NULL,
	"usuario_id" text NOT NULL,
	"descricao" text NOT NULL,
	"valor" bigint NOT NULL,
	"mes" text NOT NULL,
	"situacao" "dinheiro"."situacao_receita" DEFAULT 'prevista' NOT NULL,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "recebimento_pj_mes" CHECK (mes ~ '^[0-9]{4}-(0[1-9]|1[0-2])$')
);

CREATE TABLE "dinheiro"."receita" (
	"id" text PRIMARY KEY NOT NULL,
	"usuario_id" text NOT NULL,
	"tipo" "dinheiro"."tipo_receita" NOT NULL,
	"descricao" text,
	"valor" bigint NOT NULL,
	"mes" text NOT NULL,
	"situacao" "dinheiro"."situacao_receita" DEFAULT 'prevista' NOT NULL,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "receita_mes" CHECK (mes ~ '^[0-9]{4}-(0[1-9]|1[0-2])$')
);

CREATE TABLE "dinheiro"."recorrente" (
	"id" text PRIMARY KEY NOT NULL,
	"usuario_id" text NOT NULL,
	"natureza" text NOT NULL,
	"descricao" text NOT NULL,
	"valor" bigint NOT NULL,
	"mes_inicio" text NOT NULL,
	"mes_fim" text,
	"forma" "dinheiro"."forma_pagamento",
	"cartao_id" text,
	"tipo_receita" "dinheiro"."tipo_receita",
	"categoria_id" text,
	"dia_vencimento" smallint,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "recorrente_mes_inicio" CHECK (mes_inicio ~ '^[0-9]{4}-(0[1-9]|1[0-2])$'),
	CONSTRAINT "recorrente_natureza" CHECK (("dinheiro"."recorrente"."natureza" = 'despesa' and "dinheiro"."recorrente"."forma" is not null and "dinheiro"."recorrente"."tipo_receita" is null)
       or ("dinheiro"."recorrente"."natureza" = 'receita' and "dinheiro"."recorrente"."forma" is null and "dinheiro"."recorrente"."tipo_receita" is not null))
);

CREATE TABLE "dinheiro"."recorrente_excecao" (
	"recorrente_id" text NOT NULL,
	"mes" text NOT NULL,
	"valor" bigint,
	"removida" boolean DEFAULT false NOT NULL,
	"situacao" text,
	"ja_no_saldo_inicial" boolean DEFAULT false NOT NULL,
	CONSTRAINT "recorrente_excecao_recorrente_id_mes_pk" PRIMARY KEY("recorrente_id","mes"),
	CONSTRAINT "recorrente_excecao_mes" CHECK (mes ~ '^[0-9]{4}-(0[1-9]|1[0-2])$')
);

ALTER TABLE "dinheiro"."compra_parcelada" ADD CONSTRAINT "compra_parcelada_cartao_id_cartao_id_fk" FOREIGN KEY ("cartao_id") REFERENCES "dinheiro"."cartao"("id") ON DELETE restrict ON UPDATE no action;
ALTER TABLE "dinheiro"."compra_parcelada" ADD CONSTRAINT "compra_parcelada_categoria_id_categoria_id_fk" FOREIGN KEY ("categoria_id") REFERENCES "dinheiro"."categoria"("id") ON DELETE set null ON UPDATE no action;
ALTER TABLE "dinheiro"."lancamento" ADD CONSTRAINT "lancamento_cartao_id_cartao_id_fk" FOREIGN KEY ("cartao_id") REFERENCES "dinheiro"."cartao"("id") ON DELETE restrict ON UPDATE no action;
ALTER TABLE "dinheiro"."lancamento" ADD CONSTRAINT "lancamento_categoria_id_categoria_id_fk" FOREIGN KEY ("categoria_id") REFERENCES "dinheiro"."categoria"("id") ON DELETE set null ON UPDATE no action;
ALTER TABLE "dinheiro"."lancamento" ADD CONSTRAINT "lancamento_provisao_id_provisao_id_fk" FOREIGN KEY ("provisao_id") REFERENCES "dinheiro"."provisao"("id") ON DELETE set null ON UPDATE no action;
ALTER TABLE "dinheiro"."parcela" ADD CONSTRAINT "parcela_compra_id_compra_parcelada_id_fk" FOREIGN KEY ("compra_id") REFERENCES "dinheiro"."compra_parcelada"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "dinheiro"."parcela" ADD CONSTRAINT "parcela_provisao_id_provisao_id_fk" FOREIGN KEY ("provisao_id") REFERENCES "dinheiro"."provisao"("id") ON DELETE set null ON UPDATE no action;
ALTER TABLE "dinheiro"."provisao" ADD CONSTRAINT "provisao_cartao_id_cartao_id_fk" FOREIGN KEY ("cartao_id") REFERENCES "dinheiro"."cartao"("id") ON DELETE restrict ON UPDATE no action;
ALTER TABLE "dinheiro"."provisao" ADD CONSTRAINT "provisao_categoria_id_categoria_id_fk" FOREIGN KEY ("categoria_id") REFERENCES "dinheiro"."categoria"("id") ON DELETE set null ON UPDATE no action;
ALTER TABLE "dinheiro"."provisao_excecao" ADD CONSTRAINT "provisao_excecao_provisao_id_provisao_id_fk" FOREIGN KEY ("provisao_id") REFERENCES "dinheiro"."provisao"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "dinheiro"."recorrente" ADD CONSTRAINT "recorrente_cartao_id_cartao_id_fk" FOREIGN KEY ("cartao_id") REFERENCES "dinheiro"."cartao"("id") ON DELETE restrict ON UPDATE no action;
ALTER TABLE "dinheiro"."recorrente" ADD CONSTRAINT "recorrente_categoria_id_categoria_id_fk" FOREIGN KEY ("categoria_id") REFERENCES "dinheiro"."categoria"("id") ON DELETE set null ON UPDATE no action;
ALTER TABLE "dinheiro"."recorrente_excecao" ADD CONSTRAINT "recorrente_excecao_recorrente_id_recorrente_id_fk" FOREIGN KEY ("recorrente_id") REFERENCES "dinheiro"."recorrente"("id") ON DELETE cascade ON UPDATE no action;
CREATE INDEX "ajuste_usuario_idx" ON "dinheiro"."ajuste" USING btree ("usuario_id");
CREATE INDEX "cartao_usuario_idx" ON "dinheiro"."cartao" USING btree ("usuario_id");
CREATE UNIQUE INDEX "categoria_usuario_nome" ON "dinheiro"."categoria" USING btree ("usuario_id","nome");
CREATE INDEX "compra_parcelada_usuario_idx" ON "dinheiro"."compra_parcelada" USING btree ("usuario_id");
CREATE INDEX "conferencia_usuario_idx" ON "dinheiro"."conferencia" USING btree ("usuario_id");
CREATE INDEX "lancamento_usuario_mes_idx" ON "dinheiro"."lancamento" USING btree ("usuario_id","mes");
CREATE INDEX "provisao_usuario_idx" ON "dinheiro"."provisao" USING btree ("usuario_id");
CREATE INDEX "recebimento_pj_usuario_idx" ON "dinheiro"."recebimento_pj" USING btree ("usuario_id");
CREATE INDEX "receita_usuario_mes_idx" ON "dinheiro"."receita" USING btree ("usuario_id","mes");
CREATE INDEX "recorrente_usuario_idx" ON "dinheiro"."recorrente" USING btree ("usuario_id");
`)
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`DROP SCHEMA IF EXISTS "dinheiro" CASCADE;`)
}
