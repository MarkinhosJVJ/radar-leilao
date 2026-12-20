CREATE TABLE "buscas" (
	"id" serial PRIMARY KEY NOT NULL,
	"nome" text NOT NULL,
	"filtros" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"criado_em" timestamp DEFAULT now() NOT NULL,
	"visto_em" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "conferencias" (
	"lote_id" integer PRIMARY KEY NOT NULL,
	"itens" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"conferido_por_humano" boolean DEFAULT false NOT NULL,
	"atualizado_em" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "configuracoes" (
	"id" integer PRIMARY KEY DEFAULT 1 NOT NULL,
	"dados" jsonb DEFAULT '{}'::jsonb NOT NULL
);
--> statement-breakpoint
CREATE TABLE "leiloeiros" (
	"id" serial PRIMARY KEY NOT NULL,
	"slug" text NOT NULL,
	"nome" text NOT NULL,
	"site" text NOT NULL,
	"conector" text,
	"ativo" boolean DEFAULT true NOT NULL,
	"criado_em" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "lotes" (
	"id" serial PRIMARY KEY NOT NULL,
	"leiloeiro_id" integer,
	"id_externo" text,
	"url" text,
	"titulo" text NOT NULL,
	"descricao" text,
	"marca" text,
	"modelo" text,
	"versao" text,
	"ano_fabricacao" integer,
	"ano_modelo" integer,
	"placa" text,
	"chassi" text,
	"renavam" text,
	"cor" text,
	"combustivel" text,
	"km" integer,
	"cidade" text,
	"uf" text DEFAULT 'SP',
	"local_guarda" text,
	"fotos" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"processo" text,
	"vara" text,
	"foro" text,
	"avaliacao" numeric,
	"data_1a_praca" timestamp,
	"lance_minimo_1a" numeric,
	"data_2a_praca" timestamp,
	"lance_minimo_2a" numeric,
	"lance_atual" numeric,
	"comissao_pct" numeric,
	"aceita_parcelamento" boolean,
	"texto_edital" text,
	"edital_url" text,
	"fipe_codigo" text,
	"fipe_valor" numeric,
	"fipe_referencia" text,
	"fipe_modelo" text,
	"situacao" text DEFAULT 'aberto' NOT NULL,
	"favorito" boolean DEFAULT false NOT NULL,
	"anotacoes" text,
	"ajustes" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"criado_em" timestamp DEFAULT now() NOT NULL,
	"atualizado_em" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "processos" (
	"numero" text PRIMARY KEY NOT NULL,
	"codigo_esaj" text,
	"url_esaj" text,
	"classe" text,
	"assunto" text,
	"foro" text,
	"vara" text,
	"juiz" text,
	"situacao" text,
	"distribuicao" text,
	"valor_acao" text,
	"partes" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"movimentacoes" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"status" text DEFAULT 'ok' NOT NULL,
	"erro" text,
	"consultado_em" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "conferencias" ADD CONSTRAINT "conferencias_lote_id_lotes_id_fk" FOREIGN KEY ("lote_id") REFERENCES "public"."lotes"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "lotes" ADD CONSTRAINT "lotes_leiloeiro_id_leiloeiros_id_fk" FOREIGN KEY ("leiloeiro_id") REFERENCES "public"."leiloeiros"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "leiloeiros_slug_idx" ON "leiloeiros" USING btree ("slug");--> statement-breakpoint
CREATE UNIQUE INDEX "lotes_origem_idx" ON "lotes" USING btree ("leiloeiro_id","id_externo");