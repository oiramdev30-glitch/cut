import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";

import { usesTransactionPooler } from "../../src/db/connection-options";
import * as schema from "../../src/db/schema";

import { getTestDatabaseUrl } from "./test-database-url";

const testUrl = getTestDatabaseUrl();
export const testClient = postgres(testUrl, {
  max: 10,
  prepare: !usesTransactionPooler(testUrl),
});
export const testDb = drizzle(testClient, { schema });

export async function truncateAll(): Promise<void> {
  await testClient.unsafe(
    'TRUNCATE TABLE "lealtad_tarjetas_acceso", "lealtad_sellos", "lealtad_canjes", "lealtad_servicios", "lealtad_config", "barberia_modulos", "avisos", "notas_admin", "suscripciones", "auditoria", "admins_plataforma", "cita_servicios", "citas", "clientes", "bloqueos", "horarios_trabajo", "barbero_servicios", "servicios", "invitaciones", "barberos", "membresias", "usuarios", "barberias" RESTART IDENTITY CASCADE'
  );
}
