import { describe, expect, it } from "vitest";

import {
  assertSafeTestDatabaseUrl,
  DEFAULT_TEST_DATABASE_URL,
} from "./helpers/test-database-url";

describe("guarda de TEST_DATABASE_URL", () => {
  it("por defecto usa localhost:5433/cut_test", () => {
    const url = new URL(DEFAULT_TEST_DATABASE_URL);

    expect(url.hostname).toBe("localhost");
    expect(url.port).toBe("5433");
    expect(url.pathname).toBe("/cut_test");
  });

  it("acepta una base local que termina en _test", () => {
    expect(
      assertSafeTestDatabaseUrl(
        "postgresql://cutuser:cutpass@localhost:5433/otra_test"
      )
    ).toBe("postgresql://cutuser:cutpass@localhost:5433/otra_test");
  });

  it("rechaza Supabase aunque la base termine en _test", () => {
    expect(() =>
      assertSafeTestDatabaseUrl(
        "postgresql://usuario:clave@db.proyecto.supabase.co:5432/cut_test"
      )
    ).toThrow(/localhost/);
  });

  it("rechaza una base local que no termina en _test", () => {
    expect(() =>
      assertSafeTestDatabaseUrl(
        "postgresql://cutuser:cutpass@localhost:5433/cut"
      )
    ).toThrow(/_test/);
  });

  it("rechaza una URL inválida", () => {
    expect(() => assertSafeTestDatabaseUrl("no-es-una-url")).toThrow(
      /URL válida/
    );
  });
});
