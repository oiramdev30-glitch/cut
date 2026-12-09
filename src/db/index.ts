import postgres from "postgres";
import { drizzle } from "drizzle-orm/postgres-js";

import { usesTransactionPooler } from "./connection-options";
import * as schema from "./schema";

const url = process.env.DATABASE_URL;
if (!url) {
  throw new Error("DATABASE_URL no está definida");
}

export const client = postgres(url, {
  prepare: !usesTransactionPooler(url),
});
export const db = drizzle(client, { schema });
