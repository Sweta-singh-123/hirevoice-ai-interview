import "server-only";
import { createHash } from "crypto";
import { Ratelimit } from "@upstash/ratelimit";
import { Redis } from "@upstash/redis";

/**
 * Shared rate-limiting abstraction. Callers (candidate verification, OTP
 * generation/verification, staff login) depend only on `checkRateLimit` and
 * never touch a specific backend directly — that's what lets this module
 * swap from an in-memory Map (local dev/tests) to Upstash Redis (production)
 * with zero changes at any call site.
 *
 * `import "server-only"` above guarantees this file — and the Upstash
 * credentials it reads from process.env — can never end up in a browser
 * bundle; there is no code path that exposes them to the client.
 *
 * `RATE_LIMIT_STRATEGY` selects the backend:
 *  - "memory" (default): the in-memory limiter below. Local dev and tests
 *    only — state is a plain Map, resets on every process restart, and is
 *    NOT shared across multiple server instances. A horizontally scaled
 *    production deployment (2+ instances behind a load balancer) would have
 *    each instance enforce its own independent limit, silently weakening
 *    OTP/login brute-force protection.
 *  - "upstash": a real shared-store limiter backed by Upstash Redis's REST
 *    API (works from any Node/Edge runtime without a persistent TCP
 *    connection). Requires UPSTASH_REDIS_REST_URL and
 *    UPSTASH_REDIS_REST_TOKEN.
 *
 * `assertSafeProductionConfig` (src/server/production-guards.ts) refuses to
 * start production unless "upstash" is selected AND configured, or unless
 * RATE_LIMIT_ALLOW_SINGLE_INSTANCE=true explicitly acknowledges running the
 * in-memory limiter on a single instance. It is never silently allowed.
 */

export type RateLimitStrategy = "memory" | "upstash";

const VALID_STRATEGIES: RateLimitStrategy[] = ["memory", "upstash"];

export function getConfiguredRateLimitStrategy(): RateLimitStrategy {
  const trimmed = process.env.RATE_LIMIT_STRATEGY?.trim().toLowerCase() ?? "";
  const raw = trimmed.length > 0 ? trimmed : "memory";
  if (!VALID_STRATEGIES.includes(raw as RateLimitStrategy)) {
    throw new Error(
      `Invalid RATE_LIMIT_STRATEGY "${process.env.RATE_LIMIT_STRATEGY}" — expected "memory" or "upstash".`,
    );
  }
  return raw as RateLimitStrategy;
}

export function isUpstashConfigured(): boolean {
  return Boolean(process.env.UPSTASH_REDIS_REST_URL && process.env.UPSTASH_REDIS_REST_TOKEN);
}

export type RateLimitResult = {
  allowed: boolean;
  remaining: number;
  retryAfterMs: number;
};

/**
 * Keys are never stored raw — everything passed to either backend (an
 * interview UID, a candidate email, a staff email, an OTP challenge id) is
 * hashed first, so neither the in-memory Map nor Upstash ever holds a raw
 * identifier, only an opaque, non-reversible bucket key.
 */
function hashRateLimitKey(rawKey: string): string {
  return createHash("sha256").update(rawKey).digest("hex");
}

// ---------------------------------------------------------------------------
// In-memory backend — local development and tests only.
// ---------------------------------------------------------------------------

type RateLimitEntry = {
  count: number;
  windowStartedAt: number;
};

const memoryBuckets = new Map<string, RateLimitEntry>();

function checkRateLimitMemory(hashedKey: string, limit: number, windowMs: number): RateLimitResult {
  const now = Date.now();
  const entry = memoryBuckets.get(hashedKey);

  if (!entry || now - entry.windowStartedAt >= windowMs) {
    memoryBuckets.set(hashedKey, { count: 1, windowStartedAt: now });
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

// ---------------------------------------------------------------------------
// Upstash Redis backend — production. REST-based (no persistent TCP
// connection needed), so it works the same in Node.js and Edge runtimes.
// ---------------------------------------------------------------------------

let cachedRedisClient: Redis | null = null;

function getUpstashRedisClient(): Redis {
  if (!isUpstashConfigured()) {
    throw new Error(
      "RATE_LIMIT_STRATEGY=upstash requires UPSTASH_REDIS_REST_URL and UPSTASH_REDIS_REST_TOKEN to be set.",
    );
  }
  if (!cachedRedisClient) {
    cachedRedisClient = new Redis({
      url: process.env.UPSTASH_REDIS_REST_URL!,
      token: process.env.UPSTASH_REDIS_REST_TOKEN!,
    });
  }
  return cachedRedisClient;
}

// One Ratelimit instance per distinct (limit, window) policy — the
// underlying Redis client is still shared. Cached so repeated calls with the
// same policy (e.g. every OTP verify) reuse the same instance instead of
// constructing a new one per request.
const upstashLimiters = new Map<string, Ratelimit>();

function getUpstashLimiter(limit: number, windowMs: number): Ratelimit {
  const cacheKey = `${limit}:${windowMs}`;
  let limiter = upstashLimiters.get(cacheKey);
  if (!limiter) {
    limiter = new Ratelimit({
      redis: getUpstashRedisClient(),
      limiter: Ratelimit.slidingWindow(limit, `${windowMs} ms`),
      prefix: "hirevoice-ratelimit",
    });
    upstashLimiters.set(cacheKey, limiter);
  }
  return limiter;
}

async function checkRateLimitUpstash(
  hashedKey: string,
  limit: number,
  windowMs: number,
): Promise<RateLimitResult> {
  const limiter = getUpstashLimiter(limit, windowMs);
  const result = await limiter.limit(hashedKey);
  return {
    allowed: result.success,
    remaining: Math.max(0, result.remaining),
    retryAfterMs: Math.max(0, result.reset - Date.now()),
  };
}

// ---------------------------------------------------------------------------
// Public entry point
// ---------------------------------------------------------------------------

/**
 * Checks and consumes one unit against `key`'s bucket. `key` should be a
 * natural identifier for what's being limited (an interview UID, a
 * candidate email, a staff email, an OTP challenge id) — it's hashed before
 * ever touching either backend, so nothing sensitive is stored raw.
 */
export async function checkRateLimit(
  key: string,
  limit: number,
  windowMs: number,
): Promise<RateLimitResult> {
  const hashedKey = hashRateLimitKey(key);
  const strategy = getConfiguredRateLimitStrategy();

  if (strategy === "upstash") {
    return checkRateLimitUpstash(hashedKey, limit, windowMs);
  }
  return checkRateLimitMemory(hashedKey, limit, windowMs);
}
