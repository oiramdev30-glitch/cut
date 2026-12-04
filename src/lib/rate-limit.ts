export interface RateLimitResult {
  allowed: boolean;
  retryAfterMs: number;
}

export interface RateLimiter {
  check(key: string): RateLimitResult;
  reset(): void;
}

interface RateLimiterOptions {
  limit: number;
  windowMs: number;
  now?: () => number;
}

export function createRateLimiter({
  limit,
  windowMs,
  now = Date.now,
}: RateLimiterOptions): RateLimiter {
  const hits = new Map<string, number[]>();

  return {
    check(key: string): RateLimitResult {
      const nowMs = now();
      const windowStart = nowMs - windowMs;
      const recent = (hits.get(key) ?? []).filter(
        (timestamp) => timestamp > windowStart
      );

      if (recent.length >= limit) {
        hits.set(key, recent);
        const oldest = recent[0] ?? nowMs;
        return {
          allowed: false,
          retryAfterMs: Math.max(0, oldest + windowMs - nowMs),
        };
      }

      recent.push(nowMs);
      hits.set(key, recent);
      return { allowed: true, retryAfterMs: 0 };
    },

    reset(): void {
      hits.clear();
    },
  };
}
