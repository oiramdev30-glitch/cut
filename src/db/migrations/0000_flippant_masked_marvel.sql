CREATE TYPE "public"."estado" AS ENUM('confirmada', 'cancelada_cliente', 'cancelada_negocio', 'completada', 'no_asistio');--> statement-breakpoint
CREATE TYPE "public"."origen" AS ENUM('web', 'manual');--> statement-breakpoint
CREATE TYPE "public"."rol" AS ENUM('dueno', 'barbero');--> statement-breakpoint
CREATE TABLE "barberias" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"nombre" text NOT NULL,
	"slug" text NOT NULL,
	"timezone" text DEFAULT 'America/Mexico_City' NOT NULL,
	"telefono_whatsapp" text,
	"direccion" text,
	"paso_agenda_min" integer DEFAULT 15 NOT NULL,
	"antelacion_min_min" integer DEFAULT 60 NOT NULL,
	"anticipacion_max_dias" integer DEFAULT 30 NOT NULL,
	"horas_limite_cancelacion" integer DEFAULT 2 NOT NULL,
	"buffer_min" integer DEFAULT 0 NOT NULL,
	"activa" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "barberias_slug_unique" UNIQUE("slug")
);
--> statement-breakpoint
CREATE TABLE "usuarios" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"nombre" text NOT NULL,
	"email" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "usuarios_email_unique" UNIQUE("email")
);
--> statement-breakpoint
CREATE TABLE "membresias" (
	"barberia_id" uuid NOT NULL,
	"usuario_id" uuid NOT NULL,
	"rol" integer NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "barberos" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"barberia_id" uuid NOT NULL,
	"usuario_id" uuid,
	"nombre" text NOT NULL,
	"foto_url" text,
	"activo" boolean DEFAULT true NOT NULL,
	"orden" integer DEFAULT 0 NOT NULL,
	"archived_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "servicios" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"barberia_id" uuid NOT NULL,
	"nombre" text NOT NULL,
	"duracion_min" integer NOT NULL,
	"precio_centavos" integer NOT NULL,
	"activo" boolean DEFAULT true NOT NULL,
	"orden" integer DEFAULT 0 NOT NULL,
	"archived_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "barbero_servicios" (
	"barbero_id" uuid NOT NULL,
	"servicio_id" uuid NOT NULL,
	"duracion_min_override" integer,
	"precio_centavos_override" integer
);
--> statement-breakpoint
CREATE TABLE "horarios_trabajo" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"barberia_id" uuid NOT NULL,
	"barbero_id" uuid,
	"dia_semana" integer NOT NULL,
	"hora_inicio" text NOT NULL,
	"hora_fin" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "bloqueos" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"barberia_id" uuid NOT NULL,
	"barbero_id" uuid,
	"inicio" timestamp with time zone NOT NULL,
	"fin" timestamp with time zone NOT NULL,
	"motivo" text
);
--> statement-breakpoint
CREATE TABLE "citas" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"barberia_id" uuid NOT NULL,
	"barbero_id" uuid,
	"cliente_id" uuid,
	"inicio" timestamp with time zone NOT NULL,
	"fin" timestamp with time zone NOT NULL,
	"estado" varchar(20) DEFAULT 'confirmada',
	"origen" varchar(10) DEFAULT 'web',
	"notas" varchar(500),
	"token_hash" varchar(255),
	"recordatorio_enviado_at" timestamp with time zone,
	"cancelada_at" timestamp with time zone,
	"total_centavos" integer
);
--> statement-breakpoint
CREATE TABLE "clientes" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"barberia_id" uuid NOT NULL,
	"nombre" text NOT NULL,
	"telefono_e164" text NOT NULL,
	"notas" text
);
--> statement-breakpoint
CREATE TABLE "cita_servicios" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"cita_id" uuid NOT NULL,
	"servicio_id" uuid NOT NULL,
	"nombre" varchar(256) NOT NULL,
	"duracion_min" integer NOT NULL,
	"precio_centavos" integer NOT NULL
);
