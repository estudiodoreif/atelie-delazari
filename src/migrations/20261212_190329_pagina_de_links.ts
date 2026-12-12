import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TABLE "links_botoes" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"titulo" varchar NOT NULL,
  	"url" varchar NOT NULL,
  	"imagem_id" integer,
  	"imagem_fixa" varchar,
  	"ativo" boolean DEFAULT true
  );
  
  CREATE TABLE "links" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"salva" boolean,
  	"foto_id" integer,
  	"nome" varchar,
  	"frase" varchar,
  	"mostrar_instagram" boolean DEFAULT true,
  	"mostrar_whatsapp" boolean DEFAULT true,
  	"mostrar_facebook" boolean DEFAULT false,
  	"updated_at" timestamp(3) with time zone,
  	"created_at" timestamp(3) with time zone
  );
  
  ALTER TABLE "links_botoes" ADD CONSTRAINT "links_botoes_imagem_id_midia_id_fk" FOREIGN KEY ("imagem_id") REFERENCES "public"."midia"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "links_botoes" ADD CONSTRAINT "links_botoes_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."links"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "links" ADD CONSTRAINT "links_foto_id_midia_id_fk" FOREIGN KEY ("foto_id") REFERENCES "public"."midia"("id") ON DELETE set null ON UPDATE no action;
  CREATE INDEX "links_botoes_order_idx" ON "links_botoes" USING btree ("_order");
  CREATE INDEX "links_botoes_parent_id_idx" ON "links_botoes" USING btree ("_parent_id");
  CREATE INDEX "links_botoes_imagem_idx" ON "links_botoes" USING btree ("imagem_id");
  CREATE INDEX "links_foto_idx" ON "links" USING btree ("foto_id");
  -- O Instagram certo é o @atelie.delazari (12/12/2026); o seed tinha outro endereço.
  UPDATE "loja" SET "instagram" = 'https://www.instagram.com/atelie.delazari' WHERE "instagram" IN ('https://instagram.com/ateliedelazari', 'https://www.instagram.com/ateliedelazari');`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   DROP TABLE "links_botoes" CASCADE;
  DROP TABLE "links" CASCADE;`)
}
