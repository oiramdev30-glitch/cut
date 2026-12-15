import { isLocalDatabaseHost, validateDatabaseUrl } from "./connection-options";

export const DEFAULT_MIGRATE_DATABASE_URL =
  "postgresql://cutuser:cutpass@localhost:5433/cut";

export type MigrateDatabaseUrlErrorCode = "URL_INVALIDA" | "HOST_NO_LOCAL";

export type MigrateDatabaseUrlResult =
  | { ok: true; raw: string; hostname: string }
  | { ok: false; code: MigrateDatabaseUrlErrorCode; message: string };

const NO_LOCAL_MESSAGE =
  "db:migrate solo corre contra PostgreSQL local. Configura MIGRATE_DATABASE_URL con host localhost, 127.0.0.1 o [::1]. No se imprimió la cadena de conexión.";

function invalidMessage(code: string): string {
  return `MIGRATE_DATABASE_URL inválida (${code}). No se imprimió la cadena de conexión.`;
}

export function resolveMigrateDatabaseUrl(
  raw: string | undefined
): MigrateDatabaseUrlResult {
  const value = raw && raw.trim().length > 0 ? raw.trim() : DEFAULT_MIGRATE_DATABASE_URL;

  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return { ok: false, code: "URL_INVALIDA", message: invalidMessage("URL") };
  }

  if (url.protocol !== "postgresql:" && url.protocol !== "postgres:") {
    return {
      ok: false,
      code: "URL_INVALIDA",
      message: invalidMessage("PROTOCOLO"),
    };
  }

  if (!isLocalDatabaseHost(url.hostname)) {
    return { ok: false, code: "HOST_NO_LOCAL", message: NO_LOCAL_MESSAGE };
  }

  const validated = validateDatabaseUrl(value);
  if (!validated.ok) {
    return {
      ok: false,
      code: "URL_INVALIDA",
      message: invalidMessage(validated.code),
    };
  }

  return { ok: true, raw: validated.raw, hostname: validated.url.hostname };
}
