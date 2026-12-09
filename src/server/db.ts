import { drizzle } from "drizzle-orm/postgres-js";
import type { PostgresJsDatabase } from "drizzle-orm/postgres-js";
import postgres from "postgres";

import { usesTransactionPooler } from "../db/connection-options";
import * as schema from "../db/schema";

export type Database = PostgresJsDatabase<typeof schema>;

type PostgresClient = ReturnType<typeof postgres>;

interface DatabaseState {
  client?: PostgresClient;
  database?: Database;
}

const globalForDatabase = globalThis as unknown as {
  __cutDatabase?: DatabaseState;
};

const state: DatabaseState = globalForDatabase.__cutDatabase ?? {};
globalForDatabase.__cutDatabase = state;

export function getDatabase(): Database {
  if (state.database) {
    return state.database;
  }

  const url = process.env.DATABASE_URL;
  if (!url) {
    throw new Error("DATABASE_URL no está definida");
  }

  state.client = postgres(url, {
    max: 10,
    idle_timeout: 20,
    connect_timeout: 10,
    prepare: !usesTransactionPooler(url),
  });
  state.database = drizzle(state.client, { schema });

  return state.database;
}
