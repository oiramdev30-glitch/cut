import postgres from "postgres";
import { drizzle } from "drizzle-orm/postgres-js";

import {
  assertValidDatabaseUrl,
  usesTransactionPooler,
} from "./connection-options";
import * as schema from "./schema";

const url = assertValidDatabaseUrl(process.env.DATABASE_URL);

export const client = postgres(url, {
  prepare: !usesTransactionPooler(url),
});
export const db = drizzle(client, { schema });
