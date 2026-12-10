CREATE TYPE "public"."pago_estado" AS ENUM('pendiente', 'pagado', 'exento');--> statement-breakpoint
CREATE TYPE "public"."plan_suscripcion" AS ENUM('prueba', 'basico', 'pro');--> statement-breakpoint
CREATE TABLE "suscripciones" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"barberia_id" uuid NOT NULL,
	"plan" "plan_suscripcion" DEFAULT 'prueba' NOT NULL,
	"inicio_at" timestamp with time zone DEFAULT now() NOT NULL,
	"vence_at" timestamp with time zone,
	"pago_estado" "pago_estado" DEFAULT 'pendiente' NOT NULL,
	"monto_centavos" integer,
	"actualizada_por" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "suscripciones_monto_centavos_no_negativo" CHECK ("suscripciones"."monto_centavos" IS NULL OR "suscripciones"."monto_centavos" >= 0)
);
--> statement-breakpoint
CREATE TABLE "notas_admin" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"barberia_id" uuid NOT NULL,
	"texto" text NOT NULL,
	"creada_por" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "notas_admin_texto_longitud" CHECK (char_length("notas_admin"."texto") BETWEEN 1 AND 2000)
);
--> statement-breakpoint
ALTER TABLE "suscripciones" ADD CONSTRAINT "suscripciones_barberia_fk" FOREIGN KEY ("barberia_id") REFERENCES "public"."barberias"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "suscripciones" ADD CONSTRAINT "suscripciones_actualizada_por_fk" FOREIGN KEY ("actualizada_por") REFERENCES "public"."usuarios"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "notas_admin" ADD CONSTRAINT "notas_admin_barberia_fk" FOREIGN KEY ("barberia_id") REFERENCES "public"."barberias"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "notas_admin" ADD CONSTRAINT "notas_admin_creada_por_fk" FOREIGN KEY ("creada_por") REFERENCES "public"."usuarios"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "suscripciones_barberia_id_unique" ON "suscripciones" USING btree ("barberia_id");--> statement-breakpoint
CREATE INDEX "suscripciones_vence_at_idx" ON "suscripciones" USING btree ("vence_at");--> statement-breakpoint
CREATE INDEX "notas_admin_barberia_id_idx" ON "notas_admin" USING btree ("barberia_id");--> statement-breakpoint
INSERT INTO "suscripciones" ("barberia_id", "plan", "pago_estado")
SELECT "id", 'prueba', 'pendiente' FROM "barberias"
ON CONFLICT ("barberia_id") DO NOTHING;--> statement-breakpoint
ALTER TABLE "suscripciones" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "notas_admin" ENABLE ROW LEVEL SECURITY;