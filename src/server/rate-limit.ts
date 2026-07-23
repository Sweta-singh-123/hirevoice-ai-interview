import "server-only";

/**
 * In-memory rate limiter for local development only. It resets on every
 * server restart and does not work across multiple server instances.
 *
 * Swap this module for a Redis/Upstash-backed implementation in production —
 * the `checkRateLimit` signature is intentionally the only thing call sites
 * depend on, so that swap requires no changes at the call sites themselves.
 */

type RateLimitEntry = {
  count: number;
  windowStartedAt: number;
};

const buckets = new Map<string, RateLimitEntry>();

export type RateLimitResult = {
  allowed: boolean;
  remaining: number;
  retryAfterMs: number;
};

export function checkRateLimit(key: string, limit: number, windowMs: number): RateLimitResult {
  const now = Date.now();
  const entry = buckets.get(key);

  if (!entry || now - entry.windowStartedAt >= windowMs) {
    buckets.set(key, { count: 1, windowStartedAt: now });
    return { allowed: true, remaining: limit - 1, retryAfterMs: 0 };
  }

  if (entry.count >= limit) {
    return {
      allowed: false,
      remaining: 0,
      retryAfterMs: windowMs - (now - entry.windowStartedAt),
    };
  }

  entry.count += 1;
  return { allowed: true, remaining: limit - entry.count, retryAfterMs: 0 };
}
