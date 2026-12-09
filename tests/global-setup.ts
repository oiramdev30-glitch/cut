import { drizzle } from "drizzle-orm/postgres-js";
import { migrate } from "drizzle-orm/postgres-js/migrator";
import postgres from "postgres";

import { usesTransactionPooler } from "../src/db/connection-options";

import {
  getTestAdminDatabaseUrl,
  getTestDatabaseUrl,
  TEST_DB_NAME,
} from "./helpers/test-database-url";

export default async function globalSetup(): Promise<void> {
  const testUrl = getTestDatabaseUrl();
  const adminUrl = getTestAdminDatabaseUrl();
  const parsed = new URL(testUrl);

  console.log(
    `[tests] PostgreSQL de pruebas: ${parsed.hostname}:${parsed.port || "5432"}/${TEST_DB_NAME}`
  );

  const admin = postgres(adminUrl, {
    max: 1,
    prepare: !usesTransactionPooler(adminUrl),
  });
  try {
    await admin.unsafe(
      `SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname = '${TEST_DB_NAME}' AND pid <> pg_backend_pid()`
    );
    await admin.unsafe(`DROP DATABASE IF EXISTS "${TEST_DB_NAME}"`);
    await admin.unsafe(`CREATE DATABASE "${TEST_DB_NAME}"`);
  } finally {
    await admin.end();
  }

  const client = postgres(testUrl, {
    max: 1,
    prepare: !usesTransactionPooler(testUrl),
  });
  try {
    await migrate(drizzle(client), {
      migrationsFolder: "./src/db/migrations",
    });
  } finally {
    await client.end();
  }
}
