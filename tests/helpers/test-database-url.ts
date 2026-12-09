import { isLocalDatabaseHost } from "../../src/db/connection-options";

export const TEST_DB_NAME = "cut_test";

export const DEFAULT_TEST_DATABASE_URL =
  "postgresql://cutuser:cutpass@localhost:5433/cut_test";

export function assertSafeTestDatabaseUrl(raw: string): string {
  let url: URL;

  try {
    url = new URL(raw);
  } catch {
    throw new Error(
      "Pruebas canceladas: TEST_DATABASE_URL no es una URL válida."
    );
  }

  const host = url.hostname.toLowerCase();
  if (!isLocalDatabaseHost(host)) {
    throw new Error(
      `Pruebas canceladas: TEST_DATABASE_URL debe apuntar a localhost, no a ${host}. ` +
        "Las pruebas hacen TRUNCATE y nunca deben tocar Supabase."
    );
  }

  const database = url.pathname.replace(/^\//, "");
  if (!database.endsWith("_test")) {
    throw new Error(
      `Pruebas canceladas: la base de pruebas debe terminar en _test (recibido: ${database || "(vacía)"}).`
    );
  }

  return url.toString();
}

export function getTestDatabaseUrl(): string {
  const configured = process.env.TEST_DATABASE_URL?.trim();
  return assertSafeTestDatabaseUrl(configured || DEFAULT_TEST_DATABASE_URL);
}

export function getTestAdminDatabaseUrl(): string {
  const url = new URL(getTestDatabaseUrl());
  url.pathname = "/postgres";
  return url.toString();
}
