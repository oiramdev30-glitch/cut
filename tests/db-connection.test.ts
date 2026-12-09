import { describe, expect, it } from "vitest";

import { usesTransactionPooler } from "../src/db/connection-options";

describe("usesTransactionPooler", () => {
  it("detecta el puerto 6543", () => {
    expect(
      usesTransactionPooler("postgresql://usuario:clave@host:6543/cut")
    ).toBe(true);
  });

  it("no marca el puerto 5432 (session pooler o conexión directa)", () => {
    expect(
      usesTransactionPooler("postgresql://usuario:clave@host:5432/cut")
    ).toBe(false);
  });

  it("no marca el PostgreSQL local en 5433", () => {
    expect(
      usesTransactionPooler("postgresql://usuario:clave@localhost:5433/cut")
    ).toBe(false);
  });

  it("no marca una URL sin puerto", () => {
    expect(usesTransactionPooler("postgresql://usuario:clave@host/cut")).toBe(
      false
    );
  });

  it("no marca una URL inválida", () => {
    expect(usesTransactionPooler("no-es-una-url")).toBe(false);
  });
});
