import { MigrateDownArgs, MigrateUpArgs, sql } from '@payloadcms/db-postgres'

// O ateliê dentro das Finanças (12/12/2026): cada categoria diz se é da casa ou do ateliê, e o recebimento do
// ateliê (recebimento_pj) pode vir de um pedido (o sinal ou o restante), com o dia em que vence.
// Escrita à mão, como as do schema "dinheiro"; só acrescenta colunas.

export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
ALTER TABLE "dinheiro"."categoria" ADD COLUMN IF NOT EXISTS "lado" text NOT NULL DEFAULT 'casa';
ALTER TABLE "dinheiro"."categoria" ADD CONSTRAINT "categoria_lado" CHECK ("lado" in ('casa', 'atelie'));

ALTER TABLE "dinheiro"."recebimento_pj" ADD COLUMN IF NOT EXISTS "pedido_id" integer;
ALTER TABLE "dinheiro"."recebimento_pj" ADD COLUMN IF NOT EXISTS "parte" text;
ALTER TABLE "dinheiro"."recebimento_pj" ADD COLUMN IF NOT EXISTS "vencimento" date;
ALTER TABLE "dinheiro"."recebimento_pj" ADD CONSTRAINT "recebimento_pj_parte" CHECK ("parte" is null or "parte" in ('sinal', 'restante'));
CREATE UNIQUE INDEX IF NOT EXISTS "recebimento_pj_pedido_parte" ON "dinheiro"."recebimento_pj" ("pedido_id", "parte") WHERE "pedido_id" is not null;
`)
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
DROP INDEX IF EXISTS "dinheiro"."recebimento_pj_pedido_parte";
ALTER TABLE "dinheiro"."recebimento_pj" DROP CONSTRAINT IF EXISTS "recebimento_pj_parte";
ALTER TABLE "dinheiro"."recebimento_pj" DROP COLUMN IF EXISTS "vencimento";
ALTER TABLE "dinheiro"."recebimento_pj" DROP COLUMN IF EXISTS "parte";
ALTER TABLE "dinheiro"."recebimento_pj" DROP COLUMN IF EXISTS "pedido_id";
ALTER TABLE "dinheiro"."categoria" DROP CONSTRAINT IF EXISTS "categoria_lado";
ALTER TABLE "dinheiro"."categoria" DROP COLUMN IF EXISTS "lado";
`)
}
