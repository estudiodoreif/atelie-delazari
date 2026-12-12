import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TABLE "imagens_topo" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"imagem_id" integer,
  	"fixa" varchar,
  	"alt" varchar
  );
  
  CREATE TABLE "imagens_faixa" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"imagem_id" integer,
  	"fixa" varchar,
  	"alt" varchar
  );
  
  CREATE TABLE "imagens_orbita" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"imagem_id" integer,
  	"fixa" varchar,
  	"alt" varchar
  );
  
  CREATE TABLE "imagens_galeria" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"imagem_id" integer,
  	"fixa" varchar,
  	"alt" varchar
  );
  
  CREATE TABLE "imagens" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"updated_at" timestamp(3) with time zone,
  	"created_at" timestamp(3) with time zone
  );
  
  ALTER TABLE "imagens_topo" ADD CONSTRAINT "imagens_topo_imagem_id_midia_id_fk" FOREIGN KEY ("imagem_id") REFERENCES "public"."midia"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "imagens_topo" ADD CONSTRAINT "imagens_topo_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."imagens"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "imagens_faixa" ADD CONSTRAINT "imagens_faixa_imagem_id_midia_id_fk" FOREIGN KEY ("imagem_id") REFERENCES "public"."midia"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "imagens_faixa" ADD CONSTRAINT "imagens_faixa_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."imagens"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "imagens_orbita" ADD CONSTRAINT "imagens_orbita_imagem_id_midia_id_fk" FOREIGN KEY ("imagem_id") REFERENCES "public"."midia"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "imagens_orbita" ADD CONSTRAINT "imagens_orbita_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."imagens"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "imagens_galeria" ADD CONSTRAINT "imagens_galeria_imagem_id_midia_id_fk" FOREIGN KEY ("imagem_id") REFERENCES "public"."midia"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "imagens_galeria" ADD CONSTRAINT "imagens_galeria_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."imagens"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "imagens_topo_order_idx" ON "imagens_topo" USING btree ("_order");
  CREATE INDEX "imagens_topo_parent_id_idx" ON "imagens_topo" USING btree ("_parent_id");
  CREATE INDEX "imagens_topo_imagem_idx" ON "imagens_topo" USING btree ("imagem_id");
  CREATE INDEX "imagens_faixa_order_idx" ON "imagens_faixa" USING btree ("_order");
  CREATE INDEX "imagens_faixa_parent_id_idx" ON "imagens_faixa" USING btree ("_parent_id");
  CREATE INDEX "imagens_faixa_imagem_idx" ON "imagens_faixa" USING btree ("imagem_id");
  CREATE INDEX "imagens_orbita_order_idx" ON "imagens_orbita" USING btree ("_order");
  CREATE INDEX "imagens_orbita_parent_id_idx" ON "imagens_orbita" USING btree ("_parent_id");
  CREATE INDEX "imagens_orbita_imagem_idx" ON "imagens_orbita" USING btree ("imagem_id");
  CREATE INDEX "imagens_galeria_order_idx" ON "imagens_galeria" USING btree ("_order");
  CREATE INDEX "imagens_galeria_parent_id_idx" ON "imagens_galeria" USING btree ("_parent_id");
  CREATE INDEX "imagens_galeria_imagem_idx" ON "imagens_galeria" USING btree ("imagem_id");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   DROP TABLE "imagens_topo" CASCADE;
  DROP TABLE "imagens_faixa" CASCADE;
  DROP TABLE "imagens_orbita" CASCADE;
  DROP TABLE "imagens_galeria" CASCADE;
  DROP TABLE "imagens" CASCADE;`)
}
