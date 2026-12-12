import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_produtos_tecnica" AS ENUM('feito', 'torneado', 'entalhado', 'conjunto');
  CREATE TYPE "public"."enum_produtos_genero" AS ENUM('o', 'a');
  CREATE TYPE "public"."enum_produtos_acabamento" AS ENUM('oleo', 'cera', 'verniz', 'natural');
  CREATE TYPE "public"."enum_produtos_situacao" AS ENUM('pronta', 'encomenda', 'esgotado');
  CREATE TYPE "public"."enum_clientes_origem" AS ENUM('whatsapp', 'instagram', 'site', 'feira', 'indicacao', 'outro');
  CREATE TYPE "public"."enum_pedidos_etapa" AS ENUM('novo', 'orcamento', 'confirmado', 'producao', 'acabamento', 'pronto', 'entregue', 'cancelado');
  CREATE TYPE "public"."enum_pedidos_canal" AS ENUM('whatsapp', 'instagram', 'site', 'feira', 'indicacao', 'outro');
  CREATE TYPE "public"."enum_pedidos_forma_pagamento" AS ENUM('pix', 'cartao', 'dinheiro', 'transferencia');
  CREATE TYPE "public"."enum_pedidos_entrega" AS ENUM('retirada', 'correios', 'transportadora', 'em-maos');
  CREATE TYPE "public"."enum_lancamentos_tipo" AS ENUM('entrada', 'saida');
  CREATE TYPE "public"."enum_lancamentos_categoria" AS ENUM('venda', 'sinal', 'outra-entrada', 'madeira', 'ferramentas', 'acabamento', 'embalagem', 'frete', 'taxas', 'marketing', 'outra-saida');
  CREATE TYPE "public"."enum_lancamentos_forma" AS ENUM('pix', 'cartao', 'dinheiro', 'transferencia');
  CREATE TYPE "public"."enum_usuarios_papel" AS ENUM('estudio', 'dono');
  CREATE TABLE "produtos" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"nome" varchar NOT NULL,
  	"categoria_id" integer NOT NULL,
  	"madeira_id" integer NOT NULL,
  	"tecnica" "enum_produtos_tecnica" DEFAULT 'feito' NOT NULL,
  	"genero" "enum_produtos_genero" DEFAULT 'o' NOT NULL,
  	"acabamento" "enum_produtos_acabamento",
  	"chamada" varchar,
  	"descricao" varchar,
  	"cuidados" varchar,
  	"preco" numeric,
  	"preco_promocional" numeric,
  	"sob_consulta" boolean DEFAULT false,
  	"situacao" "enum_produtos_situacao" DEFAULT 'pronta' NOT NULL,
  	"quantidade" numeric,
  	"prazo_dias" numeric,
  	"medidas_largura" numeric,
  	"medidas_altura" numeric,
  	"medidas_profundidade" numeric,
  	"medidas_diametro" numeric,
  	"medidas_peso" numeric,
  	"foto_id" integer NOT NULL,
  	"destaque" boolean DEFAULT false,
  	"ordem_destaque" numeric DEFAULT 0,
  	"no_kit" boolean DEFAULT true,
  	"fundo_destaque_id" integer,
  	"publicado" boolean DEFAULT true,
  	"ordem" numeric DEFAULT 0,
  	"slug" varchar,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "produtos_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" integer NOT NULL,
  	"path" varchar NOT NULL,
  	"madeiras_id" integer,
  	"midia_id" integer
  );
  
  CREATE TABLE "madeiras" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"nome" varchar NOT NULL,
  	"frase" varchar NOT NULL,
  	"tom" varchar,
  	"ordem" numeric DEFAULT 0,
  	"ativa" boolean DEFAULT true,
  	"descricao" varchar,
  	"slug" varchar,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "categorias" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"nome" varchar NOT NULL,
  	"ordem" numeric DEFAULT 0,
  	"ativa" boolean DEFAULT true,
  	"foto_id" integer,
  	"enquadramento" jsonb,
  	"slug" varchar,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "depoimentos" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"nome" varchar NOT NULL,
  	"estrelas" numeric DEFAULT 5 NOT NULL,
  	"ordem" numeric DEFAULT 0,
  	"ativo" boolean DEFAULT true,
  	"texto" varchar NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "midia" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"alt" varchar,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"url" varchar,
  	"thumbnail_u_r_l" varchar,
  	"filename" varchar,
  	"mime_type" varchar,
  	"filesize" numeric,
  	"width" numeric,
  	"height" numeric
  );
  
  CREATE TABLE "clientes" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"nome" varchar NOT NULL,
  	"whatsapp" varchar,
  	"email" varchar,
  	"cidade" varchar,
  	"uf" varchar,
  	"origem" "enum_clientes_origem",
  	"ativo" boolean DEFAULT true,
  	"notas" varchar,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "pedidos_itens" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"produto_id" integer,
  	"descricao" varchar,
  	"madeira_id" integer,
  	"quantidade" numeric DEFAULT 1,
  	"preco_unitario" numeric,
  	"personalizacao" varchar
  );
  
  CREATE TABLE "pedidos" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"numero" numeric,
  	"titulo" varchar,
  	"cliente_id" integer,
  	"etapa" "enum_pedidos_etapa" DEFAULT 'novo' NOT NULL,
  	"canal" "enum_pedidos_canal" DEFAULT 'whatsapp',
  	"prazo" timestamp(3) with time zone,
  	"posicao" numeric DEFAULT 0,
  	"desconto" numeric DEFAULT 0,
  	"frete" numeric DEFAULT 0,
  	"total" numeric,
  	"forma_pagamento" "enum_pedidos_forma_pagamento",
  	"sinal" numeric DEFAULT 0,
  	"sinal_pago_em" timestamp(3) with time zone,
  	"entrega" "enum_pedidos_entrega",
  	"rastreio" varchar,
  	"entregue_em" timestamp(3) with time zone,
  	"notas" varchar,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "lancamentos" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"tipo" "enum_lancamentos_tipo" DEFAULT 'entrada' NOT NULL,
  	"descricao" varchar NOT NULL,
  	"categoria" "enum_lancamentos_categoria" NOT NULL,
  	"valor" numeric NOT NULL,
  	"vencimento" timestamp(3) with time zone NOT NULL,
  	"pago_em" timestamp(3) with time zone,
  	"forma" "enum_lancamentos_forma",
  	"pedido_id" integer,
  	"cliente_id" integer,
  	"chave" varchar,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "usuarios_sessions" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"created_at" timestamp(3) with time zone,
  	"expires_at" timestamp(3) with time zone NOT NULL
  );
  
  CREATE TABLE "usuarios" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"nome" varchar,
  	"papel" "enum_usuarios_papel" DEFAULT 'dono' NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"email" varchar NOT NULL,
  	"reset_password_token" varchar,
  	"reset_password_expiration" timestamp(3) with time zone,
  	"salt" varchar,
  	"hash" varchar,
  	"login_attempts" numeric DEFAULT 0,
  	"lock_until" timestamp(3) with time zone
  );
  
  CREATE TABLE "payload_kv" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"key" varchar NOT NULL,
  	"data" jsonb NOT NULL
  );
  
  CREATE TABLE "payload_locked_documents" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"global_slug" varchar,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "payload_locked_documents_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" integer NOT NULL,
  	"path" varchar NOT NULL,
  	"produtos_id" integer,
  	"madeiras_id" integer,
  	"categorias_id" integer,
  	"depoimentos_id" integer,
  	"midia_id" integer,
  	"clientes_id" integer,
  	"pedidos_id" integer,
  	"lancamentos_id" integer,
  	"usuarios_id" integer
  );
  
  CREATE TABLE "payload_preferences" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"key" varchar,
  	"value" jsonb,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "payload_preferences_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" integer NOT NULL,
  	"path" varchar NOT NULL,
  	"usuarios_id" integer
  );
  
  CREATE TABLE "payload_migrations" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"name" varchar,
  	"batch" numeric,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "loja" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"whatsapp" varchar NOT NULL,
  	"telefone" varchar,
  	"email" varchar,
  	"instagram" varchar,
  	"facebook" varchar,
  	"cidade" varchar,
  	"kit_minimo" numeric DEFAULT 3 NOT NULL,
  	"kit_texto" varchar DEFAULT 'Desconto especial na compra de 3 ou mais produtos.',
  	"msg_geral" varchar,
  	"msg_pronta" varchar,
  	"msg_encomenda" varchar,
  	"msg_esgotado" varchar,
  	"msg_destaque" varchar,
  	"msg_kit" varchar,
  	"msg_kit_vazio" varchar,
  	"msg_kit_desconto" varchar,
  	"updated_at" timestamp(3) with time zone,
  	"created_at" timestamp(3) with time zone
  );
  
  ALTER TABLE "produtos" ADD CONSTRAINT "produtos_categoria_id_categorias_id_fk" FOREIGN KEY ("categoria_id") REFERENCES "public"."categorias"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "produtos" ADD CONSTRAINT "produtos_madeira_id_madeiras_id_fk" FOREIGN KEY ("madeira_id") REFERENCES "public"."madeiras"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "produtos" ADD CONSTRAINT "produtos_foto_id_midia_id_fk" FOREIGN KEY ("foto_id") REFERENCES "public"."midia"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "produtos" ADD CONSTRAINT "produtos_fundo_destaque_id_midia_id_fk" FOREIGN KEY ("fundo_destaque_id") REFERENCES "public"."midia"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "produtos_rels" ADD CONSTRAINT "produtos_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."produtos"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "produtos_rels" ADD CONSTRAINT "produtos_rels_madeiras_fk" FOREIGN KEY ("madeiras_id") REFERENCES "public"."madeiras"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "produtos_rels" ADD CONSTRAINT "produtos_rels_midia_fk" FOREIGN KEY ("midia_id") REFERENCES "public"."midia"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "categorias" ADD CONSTRAINT "categorias_foto_id_midia_id_fk" FOREIGN KEY ("foto_id") REFERENCES "public"."midia"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "pedidos_itens" ADD CONSTRAINT "pedidos_itens_produto_id_produtos_id_fk" FOREIGN KEY ("produto_id") REFERENCES "public"."produtos"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "pedidos_itens" ADD CONSTRAINT "pedidos_itens_madeira_id_madeiras_id_fk" FOREIGN KEY ("madeira_id") REFERENCES "public"."madeiras"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "pedidos_itens" ADD CONSTRAINT "pedidos_itens_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."pedidos"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pedidos" ADD CONSTRAINT "pedidos_cliente_id_clientes_id_fk" FOREIGN KEY ("cliente_id") REFERENCES "public"."clientes"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "lancamentos" ADD CONSTRAINT "lancamentos_pedido_id_pedidos_id_fk" FOREIGN KEY ("pedido_id") REFERENCES "public"."pedidos"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "lancamentos" ADD CONSTRAINT "lancamentos_cliente_id_clientes_id_fk" FOREIGN KEY ("cliente_id") REFERENCES "public"."clientes"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "usuarios_sessions" ADD CONSTRAINT "usuarios_sessions_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."usuarios"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."payload_locked_documents"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_produtos_fk" FOREIGN KEY ("produtos_id") REFERENCES "public"."produtos"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_madeiras_fk" FOREIGN KEY ("madeiras_id") REFERENCES "public"."madeiras"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_categorias_fk" FOREIGN KEY ("categorias_id") REFERENCES "public"."categorias"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_depoimentos_fk" FOREIGN KEY ("depoimentos_id") REFERENCES "public"."depoimentos"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_midia_fk" FOREIGN KEY ("midia_id") REFERENCES "public"."midia"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_clientes_fk" FOREIGN KEY ("clientes_id") REFERENCES "public"."clientes"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_pedidos_fk" FOREIGN KEY ("pedidos_id") REFERENCES "public"."pedidos"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_lancamentos_fk" FOREIGN KEY ("lancamentos_id") REFERENCES "public"."lancamentos"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_usuarios_fk" FOREIGN KEY ("usuarios_id") REFERENCES "public"."usuarios"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_preferences_rels" ADD CONSTRAINT "payload_preferences_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."payload_preferences"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_preferences_rels" ADD CONSTRAINT "payload_preferences_rels_usuarios_fk" FOREIGN KEY ("usuarios_id") REFERENCES "public"."usuarios"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "produtos_categoria_idx" ON "produtos" USING btree ("categoria_id");
  CREATE INDEX "produtos_madeira_idx" ON "produtos" USING btree ("madeira_id");
  CREATE INDEX "produtos_situacao_idx" ON "produtos" USING btree ("situacao");
  CREATE INDEX "produtos_foto_idx" ON "produtos" USING btree ("foto_id");
  CREATE INDEX "produtos_fundo_destaque_idx" ON "produtos" USING btree ("fundo_destaque_id");
  CREATE INDEX "produtos_publicado_idx" ON "produtos" USING btree ("publicado");
  CREATE UNIQUE INDEX "produtos_slug_idx" ON "produtos" USING btree ("slug");
  CREATE INDEX "produtos_updated_at_idx" ON "produtos" USING btree ("updated_at");
  CREATE INDEX "produtos_created_at_idx" ON "produtos" USING btree ("created_at");
  CREATE INDEX "produtos_rels_order_idx" ON "produtos_rels" USING btree ("order");
  CREATE INDEX "produtos_rels_parent_idx" ON "produtos_rels" USING btree ("parent_id");
  CREATE INDEX "produtos_rels_path_idx" ON "produtos_rels" USING btree ("path");
  CREATE INDEX "produtos_rels_madeiras_id_idx" ON "produtos_rels" USING btree ("madeiras_id");
  CREATE INDEX "produtos_rels_midia_id_idx" ON "produtos_rels" USING btree ("midia_id");
  CREATE UNIQUE INDEX "madeiras_slug_idx" ON "madeiras" USING btree ("slug");
  CREATE INDEX "madeiras_updated_at_idx" ON "madeiras" USING btree ("updated_at");
  CREATE INDEX "madeiras_created_at_idx" ON "madeiras" USING btree ("created_at");
  CREATE INDEX "categorias_foto_idx" ON "categorias" USING btree ("foto_id");
  CREATE UNIQUE INDEX "categorias_slug_idx" ON "categorias" USING btree ("slug");
  CREATE INDEX "categorias_updated_at_idx" ON "categorias" USING btree ("updated_at");
  CREATE INDEX "categorias_created_at_idx" ON "categorias" USING btree ("created_at");
  CREATE INDEX "depoimentos_updated_at_idx" ON "depoimentos" USING btree ("updated_at");
  CREATE INDEX "depoimentos_created_at_idx" ON "depoimentos" USING btree ("created_at");
  CREATE INDEX "midia_updated_at_idx" ON "midia" USING btree ("updated_at");
  CREATE INDEX "midia_created_at_idx" ON "midia" USING btree ("created_at");
  CREATE UNIQUE INDEX "midia_filename_idx" ON "midia" USING btree ("filename");
  CREATE INDEX "clientes_updated_at_idx" ON "clientes" USING btree ("updated_at");
  CREATE INDEX "clientes_created_at_idx" ON "clientes" USING btree ("created_at");
  CREATE INDEX "pedidos_itens_order_idx" ON "pedidos_itens" USING btree ("_order");
  CREATE INDEX "pedidos_itens_parent_id_idx" ON "pedidos_itens" USING btree ("_parent_id");
  CREATE INDEX "pedidos_itens_produto_idx" ON "pedidos_itens" USING btree ("produto_id");
  CREATE INDEX "pedidos_itens_madeira_idx" ON "pedidos_itens" USING btree ("madeira_id");
  CREATE INDEX "pedidos_numero_idx" ON "pedidos" USING btree ("numero");
  CREATE INDEX "pedidos_cliente_idx" ON "pedidos" USING btree ("cliente_id");
  CREATE INDEX "pedidos_etapa_idx" ON "pedidos" USING btree ("etapa");
  CREATE INDEX "pedidos_prazo_idx" ON "pedidos" USING btree ("prazo");
  CREATE INDEX "pedidos_updated_at_idx" ON "pedidos" USING btree ("updated_at");
  CREATE INDEX "pedidos_created_at_idx" ON "pedidos" USING btree ("created_at");
  CREATE INDEX "lancamentos_tipo_idx" ON "lancamentos" USING btree ("tipo");
  CREATE INDEX "lancamentos_vencimento_idx" ON "lancamentos" USING btree ("vencimento");
  CREATE INDEX "lancamentos_pago_em_idx" ON "lancamentos" USING btree ("pago_em");
  CREATE INDEX "lancamentos_pedido_idx" ON "lancamentos" USING btree ("pedido_id");
  CREATE INDEX "lancamentos_cliente_idx" ON "lancamentos" USING btree ("cliente_id");
  CREATE UNIQUE INDEX "lancamentos_chave_idx" ON "lancamentos" USING btree ("chave");
  CREATE INDEX "lancamentos_updated_at_idx" ON "lancamentos" USING btree ("updated_at");
  CREATE INDEX "lancamentos_created_at_idx" ON "lancamentos" USING btree ("created_at");
  CREATE INDEX "usuarios_sessions_order_idx" ON "usuarios_sessions" USING btree ("_order");
  CREATE INDEX "usuarios_sessions_parent_id_idx" ON "usuarios_sessions" USING btree ("_parent_id");
  CREATE INDEX "usuarios_updated_at_idx" ON "usuarios" USING btree ("updated_at");
  CREATE INDEX "usuarios_created_at_idx" ON "usuarios" USING btree ("created_at");
  CREATE UNIQUE INDEX "usuarios_email_idx" ON "usuarios" USING btree ("email");
  CREATE UNIQUE INDEX "payload_kv_key_idx" ON "payload_kv" USING btree ("key");
  CREATE INDEX "payload_locked_documents_global_slug_idx" ON "payload_locked_documents" USING btree ("global_slug");
  CREATE INDEX "payload_locked_documents_updated_at_idx" ON "payload_locked_documents" USING btree ("updated_at");
  CREATE INDEX "payload_locked_documents_created_at_idx" ON "payload_locked_documents" USING btree ("created_at");
  CREATE INDEX "payload_locked_documents_rels_order_idx" ON "payload_locked_documents_rels" USING btree ("order");
  CREATE INDEX "payload_locked_documents_rels_parent_idx" ON "payload_locked_documents_rels" USING btree ("parent_id");
  CREATE INDEX "payload_locked_documents_rels_path_idx" ON "payload_locked_documents_rels" USING btree ("path");
  CREATE INDEX "payload_locked_documents_rels_produtos_id_idx" ON "payload_locked_documents_rels" USING btree ("produtos_id");
  CREATE INDEX "payload_locked_documents_rels_madeiras_id_idx" ON "payload_locked_documents_rels" USING btree ("madeiras_id");
  CREATE INDEX "payload_locked_documents_rels_categorias_id_idx" ON "payload_locked_documents_rels" USING btree ("categorias_id");
  CREATE INDEX "payload_locked_documents_rels_depoimentos_id_idx" ON "payload_locked_documents_rels" USING btree ("depoimentos_id");
  CREATE INDEX "payload_locked_documents_rels_midia_id_idx" ON "payload_locked_documents_rels" USING btree ("midia_id");
  CREATE INDEX "payload_locked_documents_rels_clientes_id_idx" ON "payload_locked_documents_rels" USING btree ("clientes_id");
  CREATE INDEX "payload_locked_documents_rels_pedidos_id_idx" ON "payload_locked_documents_rels" USING btree ("pedidos_id");
  CREATE INDEX "payload_locked_documents_rels_lancamentos_id_idx" ON "payload_locked_documents_rels" USING btree ("lancamentos_id");
  CREATE INDEX "payload_locked_documents_rels_usuarios_id_idx" ON "payload_locked_documents_rels" USING btree ("usuarios_id");
  CREATE INDEX "payload_preferences_key_idx" ON "payload_preferences" USING btree ("key");
  CREATE INDEX "payload_preferences_updated_at_idx" ON "payload_preferences" USING btree ("updated_at");
  CREATE INDEX "payload_preferences_created_at_idx" ON "payload_preferences" USING btree ("created_at");
  CREATE INDEX "payload_preferences_rels_order_idx" ON "payload_preferences_rels" USING btree ("order");
  CREATE INDEX "payload_preferences_rels_parent_idx" ON "payload_preferences_rels" USING btree ("parent_id");
  CREATE INDEX "payload_preferences_rels_path_idx" ON "payload_preferences_rels" USING btree ("path");
  CREATE INDEX "payload_preferences_rels_usuarios_id_idx" ON "payload_preferences_rels" USING btree ("usuarios_id");
  CREATE INDEX "payload_migrations_updated_at_idx" ON "payload_migrations" USING btree ("updated_at");
  CREATE INDEX "payload_migrations_created_at_idx" ON "payload_migrations" USING btree ("created_at");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   DROP TABLE "produtos" CASCADE;
  DROP TABLE "produtos_rels" CASCADE;
  DROP TABLE "madeiras" CASCADE;
  DROP TABLE "categorias" CASCADE;
  DROP TABLE "depoimentos" CASCADE;
  DROP TABLE "midia" CASCADE;
  DROP TABLE "clientes" CASCADE;
  DROP TABLE "pedidos_itens" CASCADE;
  DROP TABLE "pedidos" CASCADE;
  DROP TABLE "lancamentos" CASCADE;
  DROP TABLE "usuarios_sessions" CASCADE;
  DROP TABLE "usuarios" CASCADE;
  DROP TABLE "payload_kv" CASCADE;
  DROP TABLE "payload_locked_documents" CASCADE;
  DROP TABLE "payload_locked_documents_rels" CASCADE;
  DROP TABLE "payload_preferences" CASCADE;
  DROP TABLE "payload_preferences_rels" CASCADE;
  DROP TABLE "payload_migrations" CASCADE;
  DROP TABLE "loja" CASCADE;
  DROP TYPE "public"."enum_produtos_tecnica";
  DROP TYPE "public"."enum_produtos_genero";
  DROP TYPE "public"."enum_produtos_acabamento";
  DROP TYPE "public"."enum_produtos_situacao";
  DROP TYPE "public"."enum_clientes_origem";
  DROP TYPE "public"."enum_pedidos_etapa";
  DROP TYPE "public"."enum_pedidos_canal";
  DROP TYPE "public"."enum_pedidos_forma_pagamento";
  DROP TYPE "public"."enum_pedidos_entrega";
  DROP TYPE "public"."enum_lancamentos_tipo";
  DROP TYPE "public"."enum_lancamentos_categoria";
  DROP TYPE "public"."enum_lancamentos_forma";
  DROP TYPE "public"."enum_usuarios_papel";`)
}
