import { drizzle } from "drizzle-orm/postgres-js";
import { migrate } from "drizzle-orm/postgres-js/migrator";
import postgres from "postgres";

import { sanitizeConnectionError } from "../src/db/connection-errors";
import { resolveMigrateDatabaseUrl } from "../src/db/migrate-url";

async function main(): Promise<void> {
  const resolved = resolveMigrateDatabaseUrl(process.env.MIGRATE_DATABASE_URL);

  if (!resolved.ok) {
    console.error(`[db:migrate] ${resolved.message}`);
    process.exitCode = 1;
    return;
  }

  console.log(
    `[db:migrate] Aplicando migraciones en PostgreSQL local (${resolved.hostname}).`
  );

  const client = postgres(resolved.raw, { max: 1 });

  try {
    await migrate(drizzle(client), {
      migrationsFolder: "./src/db/migrations",
    });
    console.log("[db:migrate] Migraciones al día.");
  } finally {
    await client.end();
  }
}

main().catch((error: unknown) => {
  console.error(`[db:migrate] ${sanitizeConnectionError(error)}`);
  process.exitCode = 1;
});
