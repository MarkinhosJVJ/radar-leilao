CREATE TABLE "avisos_aparelhos" (
	"endpoint" text PRIMARY KEY NOT NULL,
	"p256dh" text NOT NULL,
	"auth" text NOT NULL,
	"passkey_id" text NOT NULL,
	"criado_em" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "avisos_enviados" (
	"chave" text PRIMARY KEY NOT NULL,
	"enviado_em" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "lances" (
	"id" serial PRIMARY KEY NOT NULL,
	"lote_id" integer NOT NULL,
	"valor" numeric NOT NULL,
	"data_leilao" timestamp,
	"visto_em" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "avisos_aparelhos" ADD CONSTRAINT "avisos_aparelhos_passkey_id_passkeys_id_fk" FOREIGN KEY ("passkey_id") REFERENCES "public"."passkeys"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "lances" ADD CONSTRAINT "lances_lote_id_lotes_id_fk" FOREIGN KEY ("lote_id") REFERENCES "public"."lotes"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "lances_lote_idx" ON "lances" USING btree ("lote_id");