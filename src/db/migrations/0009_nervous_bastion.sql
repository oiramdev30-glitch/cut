CREATE TYPE "public"."lealtad_premio_tipo" AS ENUM('servicio_gratis', 'descuento_porcentaje');--> statement-breakpoint
CREATE TYPE "public"."lealtad_servicios_cuentan" AS ENUM('todos', 'seleccionados');--> statement-breakpoint
CREATE TABLE "lealtad_canjes" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"barberia_id" uuid NOT NULL,
	"cliente_id" uuid NOT NULL,
	"cita_id" uuid NOT NULL,
	"canjeado_por" uuid NOT NULL,
	"sellos_usados" integer NOT NULL,
	"premio_tipo" "lealtad_premio_tipo" NOT NULL,
	"premio_porcentaje" integer,
	"premio_servicio_id" uuid,
	"premio_servicio_nombre" text,
	"premio_texto" text,
	"total_antes_centavos" integer NOT NULL,
	"total_despues_centavos" integer NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "lealtad_canjes_sellos_usados_positivos" CHECK ("lealtad_canjes"."sellos_usados" > 0),
	CONSTRAINT "lealtad_canjes_totales_no_negativos" CHECK ("lealtad_canjes"."total_antes_centavos" >= 0 AND "lealtad_canjes"."total_despues_centavos" >= 0)
);
--> statement-breakpoint
CREATE TABLE "lealtad_config" (
	"barberia_id" uuid PRIMARY KEY NOT NULL,
	"activa" boolean DEFAULT false NOT NULL,
	"meta_cortes" integer NOT NULL,
	"premio_tipo" "lealtad_premio_tipo" NOT NULL,
	"premio_servicio_id" uuid,
	"premio_porcentaje" integer,
	"premio_texto" text,
	"servicios_cuentan" "lealtad_servicios_cuentan" DEFAULT 'todos' NOT NULL,
	"color_tarjeta" text NOT NULL,
	"icono_sello" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "lealtad_config_meta_rango" CHECK ("lealtad_config"."meta_cortes" >= 2 AND "lealtad_config"."meta_cortes" <= 50),
	CONSTRAINT "lealtad_config_premio_coherente" CHECK (("lealtad_config"."premio_tipo" = 'servicio_gratis' AND "lealtad_config"."premio_servicio_id" IS NOT NULL AND "lealtad_config"."premio_porcentaje" IS NULL) OR ("lealtad_config"."premio_tipo" = 'descuento_porcentaje' AND "lealtad_config"."premio_porcentaje" IS NOT NULL AND "lealtad_config"."premio_servicio_id" IS NULL)),
	CONSTRAINT "lealtad_config_porcentaje_rango" CHECK ("lealtad_config"."premio_porcentaje" IS NULL OR ("lealtad_config"."premio_porcentaje" >= 1 AND "lealtad_config"."premio_porcentaje" <= 100)),
	CONSTRAINT "lealtad_config_premio_texto_longitud" CHECK ("lealtad_config"."premio_texto" IS NULL OR char_length("lealtad_config"."premio_texto") <= 80),
	CONSTRAINT "lealtad_config_color_hex" CHECK ("lealtad_config"."color_tarjeta" ~ '^#[0-9A-Fa-f]{6}$'),
	CONSTRAINT "lealtad_config_icono_lista" CHECK ("lealtad_config"."icono_sello" IN ('tijeras', 'estrella', 'corona', 'destellos', 'premio', 'ticket'))
);
--> statement-breakpoint
CREATE TABLE "lealtad_sellos" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"barberia_id" uuid NOT NULL,
	"cliente_id" uuid NOT NULL,
	"cita_id" uuid NOT NULL,
	"canje_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "lealtad_servicios" (
	"barberia_id" uuid NOT NULL,
	"servicio_id" uuid NOT NULL,
	CONSTRAINT "lealtad_servicios_pk" PRIMARY KEY("barberia_id","servicio_id")
);
--> statement-breakpoint
CREATE TABLE "lealtad_tarjetas_acceso" (
	"barberia_id" uuid NOT NULL,
	"cliente_id" uuid NOT NULL,
	"token_hash" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "lealtad_tarjetas_acceso_pk" PRIMARY KEY("barberia_id","cliente_id")
);
--> statement-breakpoint
CREATE UNIQUE INDEX "lealtad_canjes_cita_unique" ON "lealtad_canjes" USING btree ("cita_id");--> statement-breakpoint
CREATE UNIQUE INDEX "lealtad_canjes_id_barberia_unique" ON "lealtad_canjes" USING btree ("id","barberia_id");--> statement-breakpoint
CREATE INDEX "lealtad_canjes_barberia_cliente_idx" ON "lealtad_canjes" USING btree ("barberia_id","cliente_id");--> statement-breakpoint
CREATE UNIQUE INDEX "lealtad_sellos_cita_unique" ON "lealtad_sellos" USING btree ("cita_id");--> statement-breakpoint
CREATE UNIQUE INDEX "lealtad_sellos_id_barberia_unique" ON "lealtad_sellos" USING btree ("id","barberia_id");--> statement-breakpoint
CREATE INDEX "lealtad_sellos_barberia_cliente_idx" ON "lealtad_sellos" USING btree ("barberia_id","cliente_id");--> statement-breakpoint
CREATE INDEX "lealtad_sellos_canje_idx" ON "lealtad_sellos" USING btree ("canje_id");--> statement-breakpoint
CREATE UNIQUE INDEX "lealtad_tarjetas_acceso_token_unique" ON "lealtad_tarjetas_acceso" USING btree ("token_hash");--> statement-breakpoint
CREATE UNIQUE INDEX "servicios_id_barberia_unique" ON "servicios" USING btree ("id","barberia_id");--> statement-breakpoint
CREATE UNIQUE INDEX "citas_id_barberia_unique" ON "citas" USING btree ("id","barberia_id");--> statement-breakpoint
ALTER TABLE "lealtad_canjes" ADD CONSTRAINT "lealtad_canjes_barberia_fk" FOREIGN KEY ("barberia_id") REFERENCES "public"."barberias"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "lealtad_canjes" ADD CONSTRAINT "lealtad_canjes_cliente_barberia_fk" FOREIGN KEY ("cliente_id","barberia_id") REFERENCES "public"."clientes"("id","barberia_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "lealtad_canjes" ADD CONSTRAINT "lealtad_canjes_cita_barberia_fk" FOREIGN KEY ("cita_id","barberia_id") REFERENCES "public"."citas"("id","barberia_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "lealtad_canjes" ADD CONSTRAINT "lealtad_canjes_canjeado_por_fk" FOREIGN KEY ("canjeado_por") REFERENCES "public"."usuarios"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "lealtad_config" ADD CONSTRAINT "lealtad_config_barberia_fk" FOREIGN KEY ("barberia_id") REFERENCES "public"."barberias"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "lealtad_config" ADD CONSTRAINT "lealtad_config_premio_servicio_fk" FOREIGN KEY ("premio_servicio_id","barberia_id") REFERENCES "public"."servicios"("id","barberia_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "lealtad_sellos" ADD CONSTRAINT "lealtad_sellos_barberia_fk" FOREIGN KEY ("barberia_id") REFERENCES "public"."barberias"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "lealtad_sellos" ADD CONSTRAINT "lealtad_sellos_cliente_barberia_fk" FOREIGN KEY ("cliente_id","barberia_id") REFERENCES "public"."clientes"("id","barberia_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "lealtad_sellos" ADD CONSTRAINT "lealtad_sellos_cita_barberia_fk" FOREIGN KEY ("cita_id","barberia_id") REFERENCES "public"."citas"("id","barberia_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "lealtad_sellos" ADD CONSTRAINT "lealtad_sellos_canje_barberia_fk" FOREIGN KEY ("canje_id","barberia_id") REFERENCES "public"."lealtad_canjes"("id","barberia_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "lealtad_servicios" ADD CONSTRAINT "lealtad_servicios_barberia_fk" FOREIGN KEY ("barberia_id") REFERENCES "public"."barberias"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "lealtad_servicios" ADD CONSTRAINT "lealtad_servicios_config_fk" FOREIGN KEY ("barberia_id") REFERENCES "public"."lealtad_config"("barberia_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "lealtad_servicios" ADD CONSTRAINT "lealtad_servicios_servicio_fk" FOREIGN KEY ("servicio_id","barberia_id") REFERENCES "public"."servicios"("id","barberia_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "lealtad_tarjetas_acceso" ADD CONSTRAINT "lealtad_tarjetas_acceso_barberia_fk" FOREIGN KEY ("barberia_id") REFERENCES "public"."barberias"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "lealtad_tarjetas_acceso" ADD CONSTRAINT "lealtad_tarjetas_acceso_cliente_barberia_fk" FOREIGN KEY ("cliente_id","barberia_id") REFERENCES "public"."clientes"("id","barberia_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
--> statement-breakpoint
ALTER TABLE "lealtad_config" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "lealtad_servicios" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "lealtad_sellos" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "lealtad_canjes" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "lealtad_tarjetas_acceso" ENABLE ROW LEVEL SECURITY;
