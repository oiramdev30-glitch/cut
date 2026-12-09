import { config } from "dotenv";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";

import { sanitizeConnectionError } from "../src/db/connection-errors";
import {
  assertValidDatabaseUrl,
  usesTransactionPooler,
} from "../src/db/connection-options";
import * as schema from "../src/db/schema";

config({ path: ".env.local" });

async function main(): Promise<void> {
  const email = process.argv[2]?.trim();

  if (!email) {
    throw new Error("Uso: pnpm admin:crear <correo>");
  }

  const url = assertValidDatabaseUrl(process.env.DATABASE_URL);

  const client = postgres(url, {
    max: 1,
    prepare: !usesTransactionPooler(url),
  });
  const database = drizzle(client, { schema });

  try {
    const [usuario] = await database
      .select({ id: schema.usuarios.id, email: schema.usuarios.email })
      .from(schema.usuarios)
      .where(eq(schema.usuarios.email, email))
      .limit(1);

    if (!usuario) {
      throw new Error(
        `No existe un usuario con el correo ${email}. Crea la cuenta primero.`
      );
    }

    await database
      .insert(schema.adminsPlataforma)
      .values({ usuarioId: usuario.id })
      .onConflictDoNothing({
        target: schema.adminsPlataforma.usuarioId,
      });

    console.log(`Administrador de plataforma listo: ${usuario.email}`);
  } finally {
    await client.end();
  }
}

main().catch((error: unknown) => {
  console.error(sanitizeConnectionError(error));
  process.exitCode = 1;
});
