CREATE TABLE "invitaciones" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"barberia_id" uuid NOT NULL,
	"barbero_id" uuid NOT NULL,
	"email" text,
	"token_hash" text NOT NULL,
	"expira_at" timestamp with time zone NOT NULL,
	"usada_at" timestamp with time zone,
	"revocada_at" timestamp with time zone,
	"creada_por" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "invitaciones" ADD CONSTRAINT "invitaciones_barberia_fk" FOREIGN KEY ("barberia_id") REFERENCES "public"."barberias"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "invitaciones" ADD CONSTRAINT "invitaciones_barbero_barberia_fk" FOREIGN KEY ("barbero_id","barberia_id") REFERENCES "public"."barberos"("id","barberia_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "invitaciones" ADD CONSTRAINT "invitaciones_creada_por_fk" FOREIGN KEY ("creada_por") REFERENCES "public"."usuarios"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "invitaciones_token_hash_unique" ON "invitaciones" USING btree ("token_hash");--> statement-breakpoint
CREATE INDEX "invitaciones_barberia_id_idx" ON "invitaciones" USING btree ("barberia_id");--> statement-breakpoint
CREATE INDEX "invitaciones_barbero_id_idx" ON "invitaciones" USING btree ("barbero_id");--> statement-breakpoint
ALTER TABLE "invitaciones" ENABLE ROW LEVEL SECURITY;