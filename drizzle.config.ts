import { config } from "dotenv";
import { defineConfig } from "drizzle-kit";

import { assertValidDatabaseUrl } from "./src/db/connection-options";

config({ path: ".env.local" });

const databaseUrl = assertValidDatabaseUrl(process.env.DATABASE_URL);

export default defineConfig({
  dialect: "postgresql",
  schema: "./src/db/schema/index.ts",
  out: "./src/db/migrations",
  dbCredentials: {
    url: databaseUrl,
  },
});
