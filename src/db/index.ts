import { db } from "./index";
import { migrationsTableName, migrate } from "drizzle-orm/postgres-js";
import { eq } from "drizzle-orm";
import postgres from "postgres";

const migrationClient = postgres(process.env.DATABASE_URL!);

async function main() {
  await migrate(migrationClient, {
    migrationsFolder: "./src/db/migrations",
  });
  console.log("Migration completed successfully");
}

main()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error("Migration failed:", err);
    process.exit(1);
  });