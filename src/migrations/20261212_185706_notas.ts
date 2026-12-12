import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_notas_kind" AS ENUM('note', 'folder');
  CREATE TABLE "notas" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"title" varchar,
  	"kind" "enum_notas_kind" DEFAULT 'note' NOT NULL,
  	"parent_id" integer,
  	"body" jsonb,
  	"dono_id" integer,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "notas_id" integer;
  ALTER TABLE "notas" ADD CONSTRAINT "notas_parent_id_notas_id_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."notas"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "notas" ADD CONSTRAINT "notas_dono_id_usuarios_id_fk" FOREIGN KEY ("dono_id") REFERENCES "public"."usuarios"("id") ON DELETE set null ON UPDATE no action;
  CREATE INDEX "notas_kind_idx" ON "notas" USING btree ("kind");
  CREATE INDEX "notas_parent_idx" ON "notas" USING btree ("parent_id");
  CREATE INDEX "notas_dono_idx" ON "notas" USING btree ("dono_id");
  CREATE INDEX "notas_updated_at_idx" ON "notas" USING btree ("updated_at");
  CREATE INDEX "notas_created_at_idx" ON "notas" USING btree ("created_at");
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_notas_fk" FOREIGN KEY ("notas_id") REFERENCES "public"."notas"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "payload_locked_documents_rels_notas_id_idx" ON "payload_locked_documents_rels" USING btree ("notas_id");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "notas" DISABLE ROW LEVEL SECURITY;
  DROP TABLE "notas" CASCADE;
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_notas_fk";
  
  DROP INDEX "payload_locked_documents_rels_notas_id_idx";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "notas_id";
  DROP TYPE "public"."enum_notas_kind";`)
}
