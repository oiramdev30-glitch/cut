ALTER TABLE "barberos" ADD COLUMN "buffer_min" integer;--> statement-breakpoint
ALTER TABLE "barberos" ADD COLUMN "paso_agenda_min" integer;--> statement-breakpoint
ALTER TABLE "barberos" ADD CONSTRAINT "barberos_buffer_min_rango" CHECK ("barberos"."buffer_min" IS NULL OR ("barberos"."buffer_min" >= 0 AND "barberos"."buffer_min" <= 60));--> statement-breakpoint
ALTER TABLE "barberos" ADD CONSTRAINT "barberos_paso_agenda_min_valor" CHECK ("barberos"."paso_agenda_min" IS NULL OR "barberos"."paso_agenda_min" IN (15, 30));