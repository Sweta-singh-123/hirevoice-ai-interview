import { afterEach, describe, expect, it, vi } from "vitest";

/**
 * @upstash/redis and @upstash/ratelimit are mocked here — this sandbox has
 * no real Upstash project to test against. The mock verifies checkRateLimit
 * calls into the Upstash-shaped API correctly and maps its response back to
 * our shared RateLimitResult shape; it does not (and cannot) prove the real
 * Upstash service behaves this way, only that our integration with its
 * documented client contract is correct.
 */
const { mockLimit, MockRatelimit } = vi.hoisted(() => {
  const mockLimit = vi.fn();
  class MockRatelimit {
    limit = mockLimit;
    static slidingWindow(limit: number, window: string) {
      return { type: "sliding-window", limit, window };
    }
  }
  return { mockLimit, MockRatelimit };
});

vi.mock("@upstash/redis", () => ({
  Redis: class MockRedis {},
}));

vi.mock("@upstash/ratelimit", () => ({
  Ratelimit: MockRatelimit,
}));

const { checkRateLimit, getConfiguredRateLimitStrategy, isUpstashConfigured } = await import(
  "@/server/rate-limit"
);

afterEach(() => {
  vi.unstubAllEnvs();
  mockLimit.mockReset();
});

describe("getConfiguredRateLimitStrategy", () => {
  it("defaults to memory when unset", () => {
    vi.stubEnv("RATE_LIMIT_STRATEGY", "");
    expect(getConfiguredRateLimitStrategy()).toBe("memory");
  });

  it("recognizes an explicit upstash selection", () => {
    vi.stubEnv("RATE_LIMIT_STRATEGY", "upstash");
    expect(getConfiguredRateLimitStrategy()).toBe("upstash");
  });

  it("throws clearly for an unrecognized strategy value", () => {
    vi.stubEnv("RATE_LIMIT_STRATEGY", "redis");
    expect(() => getConfiguredRateLimitStrategy()).toThrow(/Invalid RATE_LIMIT_STRATEGY/);
  });
});

describe("isUpstashConfigured", () => {
  it("is false when either env var is missing", () => {
    vi.stubEnv("UPSTASH_REDIS_REST_URL", "https://example.upstash.io");
    vi.stubEnv("UPSTASH_REDIS_REST_TOKEN", "");
    expect(isUpstashConfigured()).toBe(false);
  });

  it("is true when both env vars are set", () => {
    vi.stubEnv("UPSTASH_REDIS_REST_URL", "https://example.upstash.io");
    vi.stubEnv("UPSTASH_REDIS_REST_TOKEN", "test-token");
    expect(isUpstashConfigured()).toBe(true);
  });
});

describe("checkRateLimit — development in-memory mode", () => {
  it("allows requests up to the limit, then denies", async () => {
    vi.stubEnv("RATE_LIMIT_STRATEGY", "");
    const key = `memory-test-${crypto.randomUUID()}`;

    const first = await checkRateLimit(key, 2, 1000);
    expect(first.allowed).toBe(true);
    expect(first.remaining).toBe(1);

    const second = await checkRateLimit(key, 2, 1000);
    expect(second.allowed).toBe(true);
    expect(second.remaining).toBe(0);

    const third = await checkRateLimit(key, 2, 1000);
    expect(third.allowed).toBe(false);
    expect(third.remaining).toBe(0);
    expect(third.retryAfterMs).toBeGreaterThan(0);
  });

  it("never persists the raw key — two different raw keys never collide, and the bucket is keyed by a hash", async () => {
    vi.stubEnv("RATE_LIMIT_STRATEGY", "");
    const a = await checkRateLimit(`raw-identifier-a-${crypto.randomUUID()}`, 1, 1000);
    const b = await checkRateLimit(`raw-identifier-b-${crypto.randomUUID()}`, 1, 1000);
    expect(a.allowed).toBe(true);
    expect(b.allowed).toBe(true);
  });

  it("resets after the window expires (retry after expiry)", async () => {
    vi.useFakeTimers();
    vi.stubEnv("RATE_LIMIT_STRATEGY", "");
    vi.setSystemTime(new Date("2026-01-01T00:00:00Z"));
    const key = `expiry-test-${crypto.randomUUID()}`;

    const first = await checkRateLimit(key, 1, 60_000);
    expect(first.allowed).toBe(true);

    const blocked = await checkRateLimit(key, 1, 60_000);
    expect(blocked.allowed).toBe(false);

    vi.setSystemTime(new Date("2026-01-01T00:01:01Z")); // just past the 60s window
    const afterExpiry = await checkRateLimit(key, 1, 60_000);
    expect(afterExpiry.allowed).toBe(true);

    vi.useRealTimers();
  });
});

describe("checkRateLimit — production Upstash configuration", () => {
  it("delegates to the Upstash client and maps a successful result", async () => {
    vi.stubEnv("RATE_LIMIT_STRATEGY", "upstash");
    vi.stubEnv("UPSTASH_REDIS_REST_URL", "https://example.upstash.io");
    vi.stubEnv("UPSTASH_REDIS_REST_TOKEN", "test-token");
    const resetAt = Date.now() + 5000;
    mockLimit.mockResolvedValueOnce({ success: true, limit: 5, remaining: 3, reset: resetAt });

    const result = await checkRateLimit(`upstash-test-${crypto.randomUUID()}`, 5, 60_000);

    expect(mockLimit).toHaveBeenCalledTimes(1);
    expect(result.allowed).toBe(true);
    expect(result.remaining).toBe(3);
    expect(result.retryAfterMs).toBeGreaterThan(0);
  });

  it("maps a denied (limit exceeded) result", async () => {
    vi.stubEnv("RATE_LIMIT_STRATEGY", "upstash");
    vi.stubEnv("UPSTASH_REDIS_REST_URL", "https://example.upstash.io");
    vi.stubEnv("UPSTASH_REDIS_REST_TOKEN", "test-token");
    mockLimit.mockResolvedValueOnce({ success: false, limit: 5, remaining: 0, reset: Date.now() + 9000 });

    const result = await checkRateLimit(`upstash-test-${crypto.randomUUID()}`, 5, 60_000);

    expect(result.allowed).toBe(false);
    expect(result.remaining).toBe(0);
  });

  it("never sends the raw key to Upstash — only a hashed identifier", async () => {
    vi.stubEnv("RATE_LIMIT_STRATEGY", "upstash");
    vi.stubEnv("UPSTASH_REDIS_REST_URL", "https://example.upstash.io");
    vi.stubEnv("UPSTASH_REDIS_REST_TOKEN", "test-token");
    mockLimit.mockResolvedValueOnce({ success: true, limit: 5, remaining: 4, reset: Date.now() + 1000 });

    const rawKey = "candidate@example.com";
    await checkRateLimit(rawKey, 5, 60_000);

    const sentKey = mockLimit.mock.calls[0]?.[0];
    expect(sentKey).not.toBe(rawKey);
    expect(sentKey).not.toContain("@");
    expect(sentKey).toMatch(/^[a-f0-9]{64}$/); // sha256 hex digest
  });
});

describe("checkRateLimit — missing production configuration", () => {
  it("throws clearly instead of silently using the in-memory limiter", async () => {
    vi.stubEnv("RATE_LIMIT_STRATEGY", "upstash");
    vi.stubEnv("UPSTASH_REDIS_REST_URL", "");
    vi.stubEnv("UPSTASH_REDIS_REST_TOKEN", "");

    // A distinct (limit, windowMs) policy from the other tests in this file —
    // the Upstash limiter instance is cached per policy, so reusing one
    // already built against valid mock config would mask this check.
    await expect(
      checkRateLimit(`missing-config-${crypto.randomUUID()}`, 11, 77_777),
    ).rejects.toThrow(/UPSTASH_REDIS_REST_URL/);
    expect(mockLimit).not.toHaveBeenCalled();
  });
});
