import { config } from "dotenv";
import { drizzle } from "drizzle-orm/postgres-js";
import { migrate } from "drizzle-orm/postgres-js/migrator";
import postgres from "postgres";

config({ path: ".env.local" });

export const TEST_DB_NAME = "cut_test";

export function buildDatabaseUrl(database: string): string {
  const base = process.env.DATABASE_URL;
  if (!base) {
    throw new Error("DATABASE_URL is not defined. Check .env.local");
  }
  const url = new URL(base);
  url.pathname = `/${database}`;
  return url.toString();
}

export default async function globalSetup(): Promise<void> {
  const admin = postgres(buildDatabaseUrl("postgres"), { max: 1 });
  try {
    await admin.unsafe(
      `SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname = '${TEST_DB_NAME}' AND pid <> pg_backend_pid()`
    );
    await admin.unsafe(`DROP DATABASE IF EXISTS "${TEST_DB_NAME}"`);
    await admin.unsafe(`CREATE DATABASE "${TEST_DB_NAME}"`);
  } finally {
    await admin.end();
  }

  const client = postgres(buildDatabaseUrl(TEST_DB_NAME), { max: 1 });
  try {
    await migrate(drizzle(client), {
      migrationsFolder: "./src/db/migrations",
    });
  } finally {
    await client.end();
  }
}
