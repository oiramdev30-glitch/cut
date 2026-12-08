import { describe, expect, it } from "vitest";

import {
  RESERVED_SLUGS,
  isReservedSlug,
  slugSchema,
} from "../src/lib/slug";

describe("slugSchema", () => {
  it.each(["barberia-centro", "abc", "a1b", "b".repeat(40)])(
    "acepta el slug %s",
    (value) => {
      expect(slugSchema.parse(value)).toBe(value);
    }
  );

  it.each([
    "ab",
    "-abc",
    "abc-",
    "abc_def",
    "abc def",
    "ábc",
    "b".repeat(41),
  ])("rechaza el slug %s", (value) => {
    expect(slugSchema.safeParse(value).success).toBe(false);
  });

  it("normaliza mayúsculas a minúsculas", () => {
    expect(slugSchema.parse("Mi-Barberia")).toBe("mi-barberia");
  });
});

describe("isReservedSlug", () => {
  it("marca los slugs reservados del contrato", () => {
    for (const slug of [
      "admin",
      "api",
      "panel",
      "login",
      "registro",
      "cancelar",
      "demo-admin",
      "_next",
      "static",
      "app",
      "www",
    ]) {
      expect(RESERVED_SLUGS.has(slug)).toBe(true);
      expect(isReservedSlug(slug)).toBe(true);
    }
  });

  it("no marca un slug normal", () => {
    expect(isReservedSlug("barberia-centro")).toBe(false);
  });
});
