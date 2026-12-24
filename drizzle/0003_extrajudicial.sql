ALTER TABLE "lotes" ADD COLUMN "tipo" text DEFAULT 'judicial' NOT NULL;--> statement-breakpoint
ALTER TABLE "lotes" ADD COLUMN "origem" text;--> statement-breakpoint
ALTER TABLE "lotes" ADD COLUMN "comitente" text;--> statement-breakpoint
ALTER TABLE "lotes" ADD COLUMN "taxas" numeric;