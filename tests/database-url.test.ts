import { describe, expect, it } from "vitest";

import {
  getConnectionErrorCode,
  sanitizeConnectionError,
  sanitizeConnectionText,
} from "../src/db/connection-errors";
import {
  assertValidDatabaseUrl,
  validateDatabaseUrl,
} from "../src/db/connection-options";

const SECRET = "S3cret-con-signos";
const POOLER = "aws-1-us-west-2.pooler.supabase.com";

function withPassword(password: string): string {
  return `postgresql://postgres.abc123:${password}@${POOLER}:5432/postgres`;
}

describe("validateDatabaseUrl", () => {
  it("acepta una cadena válida del session pooler de Supabase", () => {
    const result = validateDatabaseUrl(withPassword(SECRET));

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.url.hostname).toBe(POOLER);
      expect(result.url.port).toBe("5432");
    }
  });

  it("acepta el transaction pooler en 6543", () => {
    const result = validateDatabaseUrl(
      `postgresql://postgres.abc123:${SECRET}@${POOLER}:6543/postgres`
    );

    expect(result.ok).toBe(true);
  });

  it("acepta una base local de Docker", () => {
    const result = validateDatabaseUrl(
      "postgresql://cutuser:cutpass@localhost:5433/cut_test"
    );

    expect(result.ok).toBe(true);
  });

  it("acepta el esquema postgres://", () => {
    const result = validateDatabaseUrl(
      `postgres://postgres.abc123:${SECRET}@${POOLER}:5432/postgres`
    );

    expect(result.ok).toBe(true);
  });

  it("acepta una contraseña con caracteres especiales codificados", () => {
    const result = validateDatabaseUrl(
      `postgresql://postgres.abc123:${SECRET}%3Fparte@${POOLER}:5432/postgres`
    );

    expect(result.ok).toBe(true);
  });

  it("rechaza una URL con corchetes de [YOUR-PASSWORD]", () => {
    const result = validateDatabaseUrl(
      `postgresql://postgres.abc123:[YOUR-PASSWORD]@${POOLER}:5432/postgres`
    );

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.code).toBe("CORCHETES");
      expect(result.message).toContain("corchetes");
    }
  });

  it("rechaza más de un @ sin revelar la contraseña", () => {
    const result = validateDatabaseUrl(
      `postgresql://postgres.abc123:${SECRET}@parte@${POOLER}:5432/postgres`
    );

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.code).toBe("ARROBAS");
      expect(result.message).toContain("más de un @");
      expect(result.message).not.toContain(SECRET);
    }
  });

  it("rechaza una URL sin @", () => {
    const result = validateDatabaseUrl(
      `postgresql://${POOLER}:5432/postgres`
    );

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.code).toBe("ARROBAS");
    }
  });

  it("detecta el ? sin codificar en la contraseña", () => {
    const result = validateDatabaseUrl(withPassword(`${SECRET}?parte`));

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.code).toBe("CARACTER_INVALIDO");
      expect(result.message).toContain("%3F");
      expect(result.message).not.toContain(SECRET);
    }
  });

  it("detecta el # sin codificar en la contraseña", () => {
    const result = validateDatabaseUrl(withPassword(`${SECRET}#parte`));

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.code).toBe("CARACTER_INVALIDO");
      expect(result.message).toContain("%23");
    }
  });

  it("detecta un % sin codificar en la contraseña", () => {
    const result = validateDatabaseUrl(withPassword(`${SECRET}%zz`));

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.code).toBe("CARACTER_INVALIDO");
      expect(result.message).toContain("%25");
    }
  });

  it("rechaza un host que no es pooler de Supabase ni local", () => {
    const result = validateDatabaseUrl(
      `postgresql://postgres.abc123:${SECRET}@db.abc.supabase.co:5432/postgres`
    );

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.code).toBe("HOST_INVALIDO");
      expect(result.message).toContain("pooler de Supabase");
      expect(result.message).not.toContain(SECRET);
    }
  });

  it("rechaza un puerto inválido del pooler", () => {
    const result = validateDatabaseUrl(
      `postgresql://postgres.abc123:${SECRET}@${POOLER}:6000/postgres`
    );

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.code).toBe("PUERTO_INVALIDO");
    }
  });

  it("rechaza un protocolo que no es PostgreSQL", () => {
    const result = validateDatabaseUrl(
      `mysql://postgres.abc123:${SECRET}@${POOLER}:5432/postgres`
    );

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.code).toBe("PROTOCOLO");
    }
  });

  it("rechaza espacios o saltos de línea", () => {
    const result = validateDatabaseUrl(
      `postgresql://postgres.abc123:${SECRET} @${POOLER}:5432/postgres`
    );

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.code).toBe("ESPACIOS");
    }
  });

  it("rechaza comillas", () => {
    const result = validateDatabaseUrl(`"${withPassword(SECRET)}"`);

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.code).toBe("COMILLAS");
    }
  });

  it("rechaza una cadena vacía o ausente", () => {
    const empty = validateDatabaseUrl("");
    const missing = validateDatabaseUrl(undefined);

    expect(empty.ok).toBe(false);
    expect(missing.ok).toBe(false);
    if (!empty.ok) {
      expect(empty.code).toBe("FALTA");
    }
    if (!missing.ok) {
      expect(missing.code).toBe("FALTA");
    }
  });

  it("assertValidDatabaseUrl lanza un error claro sin el valor", () => {
    expect(() => assertValidDatabaseUrl(withPassword(`${SECRET}?parte`))).toThrow(
      /DATABASE_URL inválida \(CARACTER_INVALIDO\)/
    );

    try {
      assertValidDatabaseUrl(withPassword(`${SECRET}?parte`));
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      expect(message).not.toContain(SECRET);
    }
  });
});

describe("sanitizeConnectionError", () => {
  it("enmascara postgresql:// y postgres://", () => {
    const text = sanitizeConnectionText(
      "fallo postgresql://u:clave@host:5432/db y postgres://x:otra@host2/db2"
    );

    expect(text).toContain("postgresql://***");
    expect(text).not.toContain("clave");
    expect(text).not.toContain("otra");
  });

  it("enmascara el error y conserva el código de la causa", () => {
    const error = new Error(
      `connect ECONNREFUSED postgresql://postgres.abc:${SECRET}?x@${POOLER}:5432/postgres`,
      {
        cause: Object.assign(new Error("lookup postgres://u:p@host/db"), {
          code: "ENOTFOUND",
        }),
      }
    );

    const sanitized = sanitizeConnectionError(error);

    expect(sanitized).toContain("postgresql://***");
    expect(sanitized).toContain("ENOTFOUND");
    expect(sanitized).not.toContain(SECRET);
    expect(sanitized).not.toContain("u:p@host");
    expect(getConnectionErrorCode(error)).toBe("ENOTFOUND");
  });

  it("sanea cadenas sueltas", () => {
    const sanitized = sanitizeConnectionError(
      "no se pudo conectar a postgresql://user:clave@localhost:5433/cut"
    );

    expect(sanitized).toBe("no se pudo conectar a postgresql://***");
  });
});
