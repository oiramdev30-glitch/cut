import { describe, expect, it } from "vitest";

import {
  DEFAULT_MIGRATE_DATABASE_URL,
  resolveMigrateDatabaseUrl,
} from "../src/db/migrate-url";

describe("guarda de db:migrate", () => {
  it("usa localhost:5433/cut por defecto", () => {
    const result = resolveMigrateDatabaseUrl(undefined);

    expect(result.ok).toBe(true);
    if (!result.ok) {
      return;
    }
    expect(result.raw).toBe(DEFAULT_MIGRATE_DATABASE_URL);
    expect(result.hostname).toBe("localhost");
  });

  it("trata una variable vacía como el valor por defecto", () => {
    const result = resolveMigrateDatabaseUrl("   ");

    expect(result.ok).toBe(true);
    if (!result.ok) {
      return;
    }
    expect(result.raw).toBe(DEFAULT_MIGRATE_DATABASE_URL);
  });

  it("acepta los hosts locales permitidos", () => {
    for (const host of ["localhost", "127.0.0.1", "[::1]"]) {
      const result = resolveMigrateDatabaseUrl(
        `postgresql://cutuser:cutpass@${host}:5433/cut`
      );

      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.hostname).toBe(host);
      }
    }
  });

  it("se niega a correr contra el pooler de Supabase sin imprimir la cadena", () => {
    const raw =
      "postgresql://postgres.secreto:super-secreto@aws-1-us-west-2.pooler.supabase.com:5432/postgres";
    const result = resolveMigrateDatabaseUrl(raw);

    expect(result.ok).toBe(false);
    if (result.ok) {
      return;
    }
    expect(result.code).toBe("HOST_NO_LOCAL");
    expect(result.message).toContain("solo corre contra PostgreSQL local");
    expect(result.message).not.toContain("postgresql://");
    expect(result.message).not.toContain("super-secreto");
    expect(result.message).not.toContain("pooler.supabase.com");
  });

  it("se niega a correr contra cualquier host no local", () => {
    const result = resolveMigrateDatabaseUrl(
      "postgresql://cutuser:cutpass@192.168.1.50:5432/cut"
    );

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.code).toBe("HOST_NO_LOCAL");
    }
  });

  it("rechaza protocolos y cadenas inválidas sin filtrar el valor", () => {
    const protocolo = resolveMigrateDatabaseUrl("mysql://localhost:3306/cut");
    expect(protocolo.ok).toBe(false);
    if (!protocolo.ok) {
      expect(protocolo.code).toBe("URL_INVALIDA");
      expect(protocolo.message).not.toContain("mysql://");
    }

    const invalida = resolveMigrateDatabaseUrl(
      "postgresql://usuario:secreta%zz@localhost:5433/cut"
    );
    expect(invalida.ok).toBe(false);
    if (!invalida.ok) {
      expect(invalida.code).toBe("URL_INVALIDA");
      expect(invalida.message).not.toContain("secreta%zz");
      expect(invalida.message).not.toContain("postgresql://");
    }
  });
});
