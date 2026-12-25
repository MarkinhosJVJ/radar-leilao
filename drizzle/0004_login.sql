CREATE TABLE "convites" (
	"hash" text PRIMARY KEY NOT NULL,
	"criado_em" timestamp DEFAULT now() NOT NULL,
	"expira_em" timestamp NOT NULL,
	"usado_em" timestamp
);
--> statement-breakpoint
CREATE TABLE "desafios" (
	"hash" text PRIMARY KEY NOT NULL,
	"desafio" text NOT NULL,
	"tipo" text NOT NULL,
	"convite_hash" text,
	"expira_em" timestamp NOT NULL
);
--> statement-breakpoint
CREATE TABLE "passkeys" (
	"id" text PRIMARY KEY NOT NULL,
	"chave_publica" text NOT NULL,
	"contador" integer DEFAULT 0 NOT NULL,
	"transportes" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"nome" text NOT NULL,
	"criado_em" timestamp DEFAULT now() NOT NULL,
	"usado_em" timestamp
);
--> statement-breakpoint
CREATE TABLE "segredos" (
	"nome" text PRIMARY KEY NOT NULL,
	"valor" text NOT NULL,
	"criado_em" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "sessoes" (
	"hash" text PRIMARY KEY NOT NULL,
	"passkey_id" text NOT NULL,
	"criada_em" timestamp DEFAULT now() NOT NULL,
	"expira_em" timestamp NOT NULL
);
--> statement-breakpoint
ALTER TABLE "lotes" ADD COLUMN "fipe_minimo" numeric;--> statement-breakpoint
ALTER TABLE "lotes" ADD COLUMN "fipe_maximo" numeric;--> statement-breakpoint
ALTER TABLE "sessoes" ADD CONSTRAINT "sessoes_passkey_id_passkeys_id_fk" FOREIGN KEY ("passkey_id") REFERENCES "public"."passkeys"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "convites" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "desafios" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "passkeys" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "segredos" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "sessoes" ENABLE ROW LEVEL SECURITY;
