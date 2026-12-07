import { config } from "dotenv";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";

import * as schema from "../../src/db/schema";

config({ path: ".env.local" });

export const TEST_DB_NAME = "cut_test";

export function testDatabaseUrl(): string {
  const base = process.env.DATABASE_URL;
  if (!base) {
    throw new Error("DATABASE_URL is not defined. Check .env.local");
  }
  const url = new URL(base);
  url.pathname = `/${TEST_DB_NAME}`;
  return url.toString();
}

export const testClient = postgres(testDatabaseUrl(), { max: 10 });
export const testDb = drizzle(testClient, { schema });

export async function truncateAll(): Promise<void> {
  await testClient.unsafe(
    'TRUNCATE TABLE "auditoria", "admins_plataforma", "cita_servicios", "citas", "clientes", "bloqueos", "horarios_trabajo", "barbero_servicios", "servicios", "invitaciones", "barberos", "membresias", "usuarios", "barberias" RESTART IDENTITY CASCADE'
  );
}
