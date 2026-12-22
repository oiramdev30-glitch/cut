CREATE TYPE "public"."aviso_tipo" AS ENUM('info', 'importante');--> statement-breakpoint
CREATE TABLE "avisos" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"barberia_id" uuid NOT NULL,
	"texto" text NOT NULL,
	"tipo" "aviso_tipo" DEFAULT 'info' NOT NULL,
	"inicio_at" timestamp with time zone,
	"fin_at" timestamp with time zone,
	"activo" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "avisos_texto_longitud" CHECK (char_length("avisos"."texto") BETWEEN 1 AND 200),
	CONSTRAINT "avisos_fin_despues_inicio" CHECK ("avisos"."fin_at" IS NULL OR "avisos"."inicio_at" IS NULL OR "avisos"."fin_at" > "avisos"."inicio_at")
);
--> statement-breakpoint
CREATE TABLE "barberia_modulos" (
	"barberia_id" uuid NOT NULL,
	"modulo" text NOT NULL,
	"activo" boolean DEFAULT true NOT NULL,
	CONSTRAINT "barberia_modulos_pk" PRIMARY KEY("barberia_id","modulo"),
	CONSTRAINT "barberia_modulos_modulo_longitud" CHECK (char_length("barberia_modulos"."modulo") BETWEEN 1 AND 60)
);
--> statement-breakpoint
ALTER TABLE "barberias" ADD COLUMN "logo_path" text;--> statement-breakpoint
ALTER TABLE "barberias" ADD COLUMN "color_acento" text;--> statement-breakpoint
ALTER TABLE "barberias" ADD COLUMN "descripcion" text;--> statement-breakpoint
ALTER TABLE "barberias" ADD COLUMN "instagram" text;--> statement-breakpoint
ALTER TABLE "avisos" ADD CONSTRAINT "avisos_barberia_fk" FOREIGN KEY ("barberia_id") REFERENCES "public"."barberias"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "barberia_modulos" ADD CONSTRAINT "barberia_modulos_barberia_fk" FOREIGN KEY ("barberia_id") REFERENCES "public"."barberias"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "avisos_barberia_id_idx" ON "avisos" USING btree ("barberia_id");--> statement-breakpoint
ALTER TABLE "barberias" ADD CONSTRAINT "barberias_color_acento_hex" CHECK ("barberias"."color_acento" IS NULL OR "barberias"."color_acento" ~ '^#[0-9A-Fa-f]{6}$');--> statement-breakpoint
ALTER TABLE "barberias" ADD CONSTRAINT "barberias_descripcion_longitud" CHECK ("barberias"."descripcion" IS NULL OR char_length("barberias"."descripcion") <= 280);--> statement-breakpoint
ALTER TABLE "barberias" ADD CONSTRAINT "barberias_instagram_longitud" CHECK ("barberias"."instagram" IS NULL OR char_length("barberias"."instagram") <= 200);--> statement-breakpoint
ALTER TABLE "avisos" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "barberia_modulos" ENABLE ROW LEVEL SECURITY;