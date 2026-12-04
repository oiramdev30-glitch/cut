CREATE EXTENSION IF NOT EXISTS btree_gist;--> statement-breakpoint
ALTER TABLE "citas" ADD CONSTRAINT "citas_sin_traslape" EXCLUDE USING gist ("barbero_id" WITH =, (tstzrange("inicio", "fin", '[)')) WITH &&) WHERE ("estado" IN ('confirmada', 'completada'));--> statement-breakpoint
ALTER TABLE "barberias" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "usuarios" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "membresias" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "barberos" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "servicios" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "barbero_servicios" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "horarios_trabajo" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "bloqueos" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "clientes" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "citas" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "cita_servicios" ENABLE ROW LEVEL SECURITY;
