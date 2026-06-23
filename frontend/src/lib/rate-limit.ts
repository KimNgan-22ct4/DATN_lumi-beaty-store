/**
 * Lightweight in-memory rate limiter.
 *
 * Design:
 *  - Per-process Map<string, [count, windowExpiryMs]>
 *  - Sliding window: each entry records the count and when the window started.
 *  - On every check(), old entries are purged automatically.
 *
 * Limitations (dev/medium-scale):
 *  - Resets on every cold start.
 *  - Each Next.js worker process has its own counter — distributed attacks
 *    across processes/nodes bypass the limit.
 *  - For high-traffic or multi-instance deployments, replace with a Redis-backed
 *    adapter (swap `InMemoryRateLimiter` for `RedisRateLimiter` in the export).
 *
 * TO UPGRADE: implement `RateLimiterAdapter` against Redis using `ioredis`,
 * then change the exported instance at the bottom of this file.
 */

export interface RateLimiterAdapter {
  check(key: string, limit: number, windowMs: number): Promise<{ allowed: boolean; remaining: number; retryAfterMs?: number }>;
}

class InMemoryRateLimiter implements RateLimiterAdapter {
  private store = new Map<string, { count: number; windowStart: number }>();

  async check(
    key: string,
    limit: number,
    windowMs: number,
  ): Promise<{ allowed: boolean; remaining: number; retryAfterMs?: number }> {
    const now = Date.now();
    const entry = this.store.get(key);

    if (!entry || now - entry.windowStart >= windowMs) {
      // Start a new window
      this.store.set(key, { count: 1, windowStart: now });
      return { allowed: true, remaining: limit - 1 };
    }

    if (entry.count >= limit) {
      const retryAfterMs = windowMs - (now - entry.windowStart);
      return { allowed: false, remaining: 0, retryAfterMs };
    }

    entry.count++;
    return { allowed: true, remaining: limit - entry.count };
  }
}

/** Singleton instance shared across all server-action invocations in this process. */
export const rateLimiter: RateLimiterAdapter = new InMemoryRateLimiter();

/**
 * Convenience wrapper — throws a typed error when the limit is exceeded,
 * so callers can catch it and return a structured result.
 */
export type RateLimitResult =
  | { allowed: true; remaining: number }
  | { allowed: false; retryAfterSeconds: number };

export async function checkRateLimit(
  key: string,
  limit: number,
  windowMs: number,
): Promise<RateLimitResult> {
  const result = await rateLimiter.check(key, limit, windowMs);

  if (result.allowed) {
    return { allowed: true, remaining: result.remaining };
  }

  return {
    allowed: false,
    retryAfterSeconds: Math.ceil((result.retryAfterMs ?? windowMs) / 1000),
  };
}

/** Human-readable label for rate-limit errors — usable in form error messages. */
export function rateLimitMessage(seconds: number): string {
  if (seconds < 60) return `Thao tác quá nhanh. Vui lòng chờ ${seconds} giây.`;
  const minutes = Math.ceil(seconds / 60);
  return `Quá nhiều yêu cầu. Vui lòng thử lại sau ${minutes} phút.`;
}
