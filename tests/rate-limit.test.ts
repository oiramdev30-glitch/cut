import { describe, expect, it } from "vitest";

import { createRateLimiter } from "../src/lib/rate-limit";

describe("createRateLimiter", () => {
  it("permite hasta el límite dentro de la ventana", () => {
    let now = 0;
    const limiter = createRateLimiter({
      limit: 2,
      windowMs: 1000,
      now: () => now,
    });

    expect(limiter.check("ip").allowed).toBe(true);
    now = 100;
    expect(limiter.check("ip").allowed).toBe(true);

    const blocked = limiter.check("ip");
    expect(blocked.allowed).toBe(false);
    expect(blocked.retryAfterMs).toBe(900);
  });

  it("vuelve a permitir al expirar la ventana", () => {
    let now = 0;
    const limiter = createRateLimiter({
      limit: 1,
      windowMs: 1000,
      now: () => now,
    });

    expect(limiter.check("ip").allowed).toBe(true);
    expect(limiter.check("ip").allowed).toBe(false);

    now = 1001;
    expect(limiter.check("ip").allowed).toBe(true);
  });

  it("separa los límites por llave", () => {
    const now = 0;
    const limiter = createRateLimiter({
      limit: 1,
      windowMs: 1000,
      now: () => now,
    });

    expect(limiter.check("a").allowed).toBe(true);
    expect(limiter.check("b").allowed).toBe(true);
  });

  it("reset limpia los contadores", () => {
    const now = 0;
    const limiter = createRateLimiter({
      limit: 1,
      windowMs: 1000,
      now: () => now,
    });

    expect(limiter.check("ip").allowed).toBe(true);
    expect(limiter.check("ip").allowed).toBe(false);
    limiter.reset();
    expect(limiter.check("ip").allowed).toBe(true);
  });
});
