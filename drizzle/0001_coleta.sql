CREATE TABLE "coletas" (
	"id" serial PRIMARY KEY NOT NULL,
	"fonte" text NOT NULL,
	"inicio" timestamp DEFAULT now() NOT NULL,
	"fim" timestamp,
	"status" text DEFAULT 'rodando' NOT NULL,
	"encontrados" integer DEFAULT 0 NOT NULL,
	"novos" integer DEFAULT 0 NOT NULL,
	"atualizados" integer DEFAULT 0 NOT NULL,
	"ignorados" integer DEFAULT 0 NOT NULL,
	"erros" jsonb DEFAULT '[]'::jsonb NOT NULL
);
--> statement-breakpoint
CREATE TABLE "fipe_cache" (
	"chave" text PRIMARY KEY NOT NULL,
	"dados" jsonb NOT NULL,
	"atualizado_em" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "lotes" ADD COLUMN "fonte" text;--> statement-breakpoint
ALTER TABLE "lotes" ADD COLUMN "fipe_auto" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "lotes" ADD COLUMN "fipe_tentada_em" timestamp;--> statement-breakpoint
ALTER TABLE "lotes" ADD COLUMN "visto_na_fonte_em" timestamp;--> statement-breakpoint
ALTER TABLE "lotes" ADD COLUMN "detalhado_em" timestamp;