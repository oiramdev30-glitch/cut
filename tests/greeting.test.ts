import { describe, expect, it } from "vitest";

import { primerNombre, saludo } from "@/lib/greeting";

describe("saludo", () => {
  it("saluda de buenos días antes del mediodía", () => {
    expect(saludo("00:00")).toBe("Buen día");
    expect(saludo("11:59")).toBe("Buen día");
  });

  it("saluda de buenas tardes desde el mediodía hasta las 19", () => {
    expect(saludo("12:00")).toBe("Buenas tardes");
    expect(saludo("18:59")).toBe("Buenas tardes");
  });

  it("saluda de buenas noches desde las 19", () => {
    expect(saludo("19:00")).toBe("Buenas noches");
    expect(saludo("23:59")).toBe("Buenas noches");
  });

  it("usa un saludo neutral si la hora no es válida", () => {
    expect(saludo("")).toBe("Buen día");
    expect(saludo("xx")).toBe("Buen día");
  });
});

describe("primerNombre", () => {
  it("toma la primera palabra y limpia espacios", () => {
    expect(primerNombre("  Ana María López ")).toBe("Ana");
  });

  it("conserva un nombre de una sola palabra", () => {
    expect(primerNombre("Ana")).toBe("Ana");
  });
});
