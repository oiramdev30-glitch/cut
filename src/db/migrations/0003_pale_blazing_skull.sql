ALTER TABLE "barbero_servicios" ADD CONSTRAINT "barbero_servicios_pk" PRIMARY KEY("barbero_id","servicio_id");--> statement-breakpoint
CREATE UNIQUE INDEX "membresias_barberia_usuario_unique" ON "membresias" USING btree ("barberia_id","usuario_id");--> statement-breakpoint
CREATE UNIQUE INDEX "barberos_id_barberia_unique" ON "barberos" USING btree ("id","barberia_id");--> statement-breakpoint
CREATE UNIQUE INDEX "clientes_id_barberia_unique" ON "clientes" USING btree ("id","barberia_id");--> statement-breakpoint
CREATE UNIQUE INDEX "citas_token_hash_unique" ON "citas" USING btree ("token_hash");--> statement-breakpoint
CREATE INDEX "membresias_usuario_id_idx" ON "membresias" USING btree ("usuario_id");--> statement-breakpoint
CREATE INDEX "barberos_barberia_id_idx" ON "barberos" USING btree ("barberia_id");--> statement-breakpoint
CREATE INDEX "servicios_barberia_id_idx" ON "servicios" USING btree ("barberia_id");--> statement-breakpoint
CREATE INDEX "barbero_servicios_servicio_id_idx" ON "barbero_servicios" USING btree ("servicio_id");--> statement-breakpoint
CREATE INDEX "horarios_trabajo_barberia_id_idx" ON "horarios_trabajo" USING btree ("barberia_id");--> statement-breakpoint
CREATE INDEX "bloqueos_barberia_id_idx" ON "bloqueos" USING btree ("barberia_id");--> statement-breakpoint
CREATE INDEX "citas_barberia_id_idx" ON "citas" USING btree ("barberia_id");--> statement-breakpoint
CREATE INDEX "citas_barbero_id_idx" ON "citas" USING btree ("barbero_id");--> statement-breakpoint
CREATE INDEX "citas_cliente_id_idx" ON "citas" USING btree ("cliente_id");--> statement-breakpoint
CREATE INDEX "cita_servicios_cita_id_idx" ON "cita_servicios" USING btree ("cita_id");--> statement-breakpoint
CREATE INDEX "cita_servicios_servicio_id_idx" ON "cita_servicios" USING btree ("servicio_id");--> statement-breakpoint
ALTER TABLE "citas" ADD CONSTRAINT "citas_barberia_fk" FOREIGN KEY ("barberia_id") REFERENCES "public"."barberias"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "citas" ADD CONSTRAINT "citas_barbero_barberia_fk" FOREIGN KEY ("barbero_id","barberia_id") REFERENCES "public"."barberos"("id","barberia_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "citas" ADD CONSTRAINT "citas_cliente_barberia_fk" FOREIGN KEY ("cliente_id","barberia_id") REFERENCES "public"."clientes"("id","barberia_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "horarios_trabajo" ADD CONSTRAINT "horarios_hora_fin_despues_inicio" CHECK ("horarios_trabajo"."hora_fin" > "horarios_trabajo"."hora_inicio");--> statement-breakpoint
ALTER TABLE "bloqueos" ADD CONSTRAINT "bloqueos_fin_despues_inicio" CHECK ("bloqueos"."fin" > "bloqueos"."inicio");--> statement-breakpoint
ALTER TABLE "citas" ADD CONSTRAINT "citas_fin_despues_inicio" CHECK ("citas"."fin" > "citas"."inicio");
