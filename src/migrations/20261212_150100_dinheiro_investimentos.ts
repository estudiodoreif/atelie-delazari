import { MigrateDownArgs, MigrateUpArgs, sql } from '@payloadcms/db-postgres'

// Investimentos (29/11/2026): the investments, their movements and the Banco Central's daily series, in the
// "dinheiro" schema (src/studio/dinheiro/dados/schema.ts). Written by hand, like 20261212_150000_dinheiro, since
// Payload's migrate:create only sees its collections. Only creates; touches nothing that exists.

export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
CREATE TABLE IF NOT EXISTS "dinheiro"."investimento" (
	"id" text PRIMARY KEY NOT NULL,
	"usuario_id" text NOT NULL,
	"nome" text NOT NULL,
	"tipo" text NOT NULL,
	"percentual_cdi" integer,
	"vencimento" date,
	"instituicao" text,
	"arquivado" boolean DEFAULT false NOT NULL,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "investimento_tipo" CHECK ("dinheiro"."investimento"."tipo" in ('cdi', 'dolar')),
	CONSTRAINT "investimento_percentual" CHECK (("dinheiro"."investimento"."tipo" = 'cdi') = ("dinheiro"."investimento"."percentual_cdi" is not null))
);

CREATE TABLE IF NOT EXISTS "dinheiro"."movimento_investimento" (
	"id" text PRIMARY KEY NOT NULL,
	"usuario_id" text NOT NULL,
	"investimento_id" text NOT NULL,
	"tipo" text NOT NULL,
	"data" date NOT NULL,
	"valor" bigint NOT NULL,
	"quantidade" bigint,
	"lancamento_id" text,
	"receita_id" text,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "movimento_investimento_tipo" CHECK ("dinheiro"."movimento_investimento"."tipo" in ('aplicacao', 'resgate', 'acerto')),
	CONSTRAINT "movimento_investimento_valor" CHECK ("dinheiro"."movimento_investimento"."valor" >= 0 and ("dinheiro"."movimento_investimento"."quantidade" is null or "dinheiro"."movimento_investimento"."quantidade" >= 0))
);

CREATE TABLE IF NOT EXISTS "dinheiro"."indice" (
	"serie" text NOT NULL,
	"data" date NOT NULL,
	"valor" double precision NOT NULL,
	CONSTRAINT "indice_serie_data_pk" PRIMARY KEY("serie","data")
);

CREATE TABLE IF NOT EXISTS "dinheiro"."indice_verificacao" (
	"serie" text PRIMARY KEY NOT NULL,
	"verificado_em" timestamp with time zone NOT NULL,
	"coberto_desde" date NOT NULL
);

ALTER TABLE "dinheiro"."movimento_investimento" ADD CONSTRAINT "movimento_investimento_investimento_id_investimento_id_fk" FOREIGN KEY ("investimento_id") REFERENCES "dinheiro"."investimento"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "dinheiro"."movimento_investimento" ADD CONSTRAINT "movimento_investimento_lancamento_id_lancamento_id_fk" FOREIGN KEY ("lancamento_id") REFERENCES "dinheiro"."lancamento"("id") ON DELETE set null ON UPDATE no action;
ALTER TABLE "dinheiro"."movimento_investimento" ADD CONSTRAINT "movimento_investimento_receita_id_receita_id_fk" FOREIGN KEY ("receita_id") REFERENCES "dinheiro"."receita"("id") ON DELETE set null ON UPDATE no action;
CREATE INDEX IF NOT EXISTS "investimento_usuario_idx" ON "dinheiro"."investimento" USING btree ("usuario_id");
CREATE INDEX IF NOT EXISTS "movimento_investimento_usuario_idx" ON "dinheiro"."movimento_investimento" USING btree ("usuario_id","investimento_id");
CREATE UNIQUE INDEX IF NOT EXISTS "movimento_investimento_lancamento" ON "dinheiro"."movimento_investimento" USING btree ("lancamento_id");
CREATE UNIQUE INDEX IF NOT EXISTS "movimento_investimento_receita" ON "dinheiro"."movimento_investimento" USING btree ("receita_id");
`)
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
DROP TABLE IF EXISTS "dinheiro"."movimento_investimento";
DROP TABLE IF EXISTS "dinheiro"."investimento";
DROP TABLE IF EXISTS "dinheiro"."indice";
DROP TABLE IF EXISTS "dinheiro"."indice_verificacao";
`)
}
