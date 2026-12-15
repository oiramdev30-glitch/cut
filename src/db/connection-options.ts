import { z } from "zod";

const LOCAL_DATABASE_HOSTS = new Set(["localhost", "127.0.0.1", "[::1]"]);

const SUPABASE_POOLER_SUFFIX = ".pooler.supabase.com";

const databaseUrlSchema = z
  .string()
  .min(1, { message: "DATABASE_URL está vacía." });

export type DatabaseUrlErrorCode =
  | "FALTA"
  | "ESPACIOS"
  | "CORCHETES"
  | "COMILLAS"
  | "ARROBAS"
  | "CARACTER_INVALIDO"
  | "PROTOCOLO"
  | "PUERTO_INVALIDO"
  | "HOST_INVALIDO"
  | "URL_INVALIDA";

export type DatabaseUrlValidation =
  | { ok: true; raw: string; url: URL }
  | { ok: false; code: DatabaseUrlErrorCode; message: string };

export function isLocalDatabaseHost(hostname: string): boolean {
  return LOCAL_DATABASE_HOSTS.has(hostname.toLowerCase());
}

export function isLocalDatabaseUrl(databaseUrl: string): boolean {
  try {
    return isLocalDatabaseHost(new URL(databaseUrl).hostname);
  } catch {
    return false;
  }
}

export function usesTransactionPooler(databaseUrl: string): boolean {
  try {
    return new URL(databaseUrl).port === "6543";
  } catch {
    return false;
  }
}

function countOccurrences(value: string, character: string): number {
  return value.split(character).length - 1;
}

function getUserInfo(value: string): string | null {
  const schemeEnd = value.indexOf("://");
  const at = value.lastIndexOf("@");

  if (schemeEnd < 0 || at < schemeEnd) {
    return null;
  }

  return value.slice(schemeEnd + 3, at);
}

function invalidCredentialsMessage(character: string, encoded: string): string {
  return `La contraseña de DATABASE_URL contiene "${character}" sin codificar: usa ${encoded} o simplifica la contraseña.`;
}

export function validateDatabaseUrl(
  raw: string | undefined
): DatabaseUrlValidation {
  if (raw === undefined) {
    return {
      ok: false,
      code: "FALTA",
      message: "DATABASE_URL no está definida en .env.local.",
    };
  }

  const parsedShape = databaseUrlSchema.safeParse(raw);
  if (!parsedShape.success) {
    return {
      ok: false,
      code: "FALTA",
      message: parsedShape.error.issues[0]?.message ?? "DATABASE_URL está vacía.",
    };
  }

  const value = parsedShape.data;

  if (value !== value.trim() || /\s/.test(value)) {
    return {
      ok: false,
      code: "ESPACIOS",
      message:
        "DATABASE_URL contiene espacios o saltos de línea: debe ir en una sola línea sin espacios.",
    };
  }

  if (/["']/.test(value)) {
    return {
      ok: false,
      code: "COMILLAS",
      message:
        "DATABASE_URL contiene comillas: quita las comillas alrededor de la cadena.",
    };
  }

  const atCount = countOccurrences(value, "@");
  if (atCount === 0) {
    return {
      ok: false,
      code: "ARROBAS",
      message:
        "DATABASE_URL no contiene @: el formato debe ser postgresql://usuario:contraseña@host:puerto/base.",
    };
  }

  if (atCount > 1) {
    return {
      ok: false,
      code: "ARROBAS",
      message:
        "DATABASE_URL contiene más de un @: codifica o simplifica la contraseña.",
    };
  }

  const userInfo = getUserInfo(value);
  if (userInfo === null) {
    return {
      ok: false,
      code: "URL_INVALIDA",
      message:
        "DATABASE_URL no se puede parsear como URL. Revisa el formato postgresql://usuario:contraseña@host:puerto/base.",
    };
  }

  if (/\[|\]/.test(userInfo)) {
    return {
      ok: false,
      code: "CORCHETES",
      message:
        "DATABASE_URL tiene corchetes: reemplaza [YOUR-PASSWORD] por tu contraseña real.",
    };
  }

  if (userInfo.includes("?")) {
    return {
      ok: false,
      code: "CARACTER_INVALIDO",
      message: invalidCredentialsMessage("?", "%3F"),
    };
  }

  if (userInfo.includes("#")) {
    return {
      ok: false,
      code: "CARACTER_INVALIDO",
      message: invalidCredentialsMessage("#", "%23"),
    };
  }

  if (userInfo.includes("/")) {
    return {
      ok: false,
      code: "CARACTER_INVALIDO",
      message: invalidCredentialsMessage("/", "%2F"),
    };
  }

  if (userInfo.includes("\\")) {
    return {
      ok: false,
      code: "CARACTER_INVALIDO",
      message: invalidCredentialsMessage("\\", "%5C"),
    };
  }

  if (/%(?![0-9A-Fa-f]{2})/.test(userInfo)) {
    return {
      ok: false,
      code: "CARACTER_INVALIDO",
      message: invalidCredentialsMessage("%", "%25"),
    };
  }

  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return {
      ok: false,
      code: "URL_INVALIDA",
      message:
        "DATABASE_URL no se puede parsear como URL. Revisa corchetes, espacios y caracteres especiales en la contraseña.",
    };
  }

  if (url.protocol !== "postgresql:" && url.protocol !== "postgres:") {
    return {
      ok: false,
      code: "PROTOCOLO",
      message:
        "DATABASE_URL debe empezar con postgresql:// (o postgres://).",
    };
  }

  const host = url.hostname.toLowerCase();
  if (!host) {
    return {
      ok: false,
      code: "HOST_INVALIDO",
      message: "DATABASE_URL no tiene host.",
    };
  }

  const isSupabasePooler = host.endsWith(SUPABASE_POOLER_SUFFIX);

  if (!isLocalDatabaseHost(host) && !isSupabasePooler) {
    return {
      ok: false,
      code: "HOST_INVALIDO",
      message:
        "El host de DATABASE_URL no es un pooler de Supabase ni un PostgreSQL local.",
    };
  }

  if (isSupabasePooler && url.port && url.port !== "5432" && url.port !== "6543") {
    return {
      ok: false,
      code: "PUERTO_INVALIDO",
      message:
        "El puerto de DATABASE_URL debe ser 5432 (session pooler) o 6543 (transaction pooler).",
    };
  }

  return { ok: true, raw: value, url };
}

export function assertValidDatabaseUrl(raw: string | undefined): string {
  const result = validateDatabaseUrl(raw);

  if (!result.ok) {
    throw new Error(`DATABASE_URL inválida (${result.code}): ${result.message}`);
  }

  return result.raw;
}
