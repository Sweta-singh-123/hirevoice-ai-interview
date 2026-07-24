import { afterEach, describe, expect, it, vi } from "vitest";
import { isMockFallbackAllowed } from "@/server/env";
import { assertSafeProductionConfig, UnsafeProductionConfigError } from "@/server/production-guards";
import { devOtpAdapter } from "@/server/otp-adapter.dev";

const VALID_SECRET = "a".repeat(40);

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("assertSafeProductionConfig", () => {
  it("does nothing outside production, no matter how broken the config is", () => {
    vi.stubEnv("NODE_ENV", "development");
    vi.stubEnv("DATABASE_URL", "");
    vi.stubEnv("AUTH_SECRET", "");
    expect(() => assertSafeProductionConfig()).not.toThrow();
  });

  it("throws in production when DATABASE_URL is missing", () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("DATABASE_URL", "");
    vi.stubEnv("AUTH_SECRET", VALID_SECRET);
    expect(() => assertSafeProductionConfig()).toThrow(UnsafeProductionConfigError);
  });

  it("throws in production when AUTH_SECRET is missing", () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("DATABASE_URL", "postgresql://example");
    vi.stubEnv("AUTH_SECRET", "");
    expect(() => assertSafeProductionConfig()).toThrow(UnsafeProductionConfigError);
  });

  it("throws in production when AUTH_SECRET is a known placeholder value", () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("DATABASE_URL", "postgresql://example");
    vi.stubEnv("AUTH_SECRET", "changeme");
    expect(() => assertSafeProductionConfig()).toThrow(UnsafeProductionConfigError);
  });

  it("throws in production when AUTH_SECRET is shorter than 32 characters", () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("DATABASE_URL", "postgresql://example");
    vi.stubEnv("AUTH_SECRET", "too-short");
    expect(() => assertSafeProductionConfig()).toThrow(UnsafeProductionConfigError);
  });

  it("throws in production when NEXTAUTH_URL is not https", () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("DATABASE_URL", "postgresql://example");
    vi.stubEnv("AUTH_SECRET", VALID_SECRET);
    vi.stubEnv("NEXTAUTH_URL", "http://example.com");
    expect(() => assertSafeProductionConfig()).toThrow(UnsafeProductionConfigError);
  });

  it("throws in production when DEBUG logging is enabled", () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("DATABASE_URL", "postgresql://example");
    vi.stubEnv("AUTH_SECRET", VALID_SECRET);
    vi.stubEnv("NEXTAUTH_URL", "https://example.com");
    vi.stubEnv("DEBUG", "true");
    vi.stubEnv("RATE_LIMIT_ALLOW_SINGLE_INSTANCE", "true");
    expect(() => assertSafeProductionConfig()).toThrow(UnsafeProductionConfigError);
  });

  it("throws in production when the in-memory rate limiter has not been acknowledged", () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("DATABASE_URL", "postgresql://example");
    vi.stubEnv("AUTH_SECRET", VALID_SECRET);
    vi.stubEnv("NEXTAUTH_URL", "https://example.com");
    vi.stubEnv("RATE_LIMIT_ALLOW_SINGLE_INSTANCE", "");
    expect(() => assertSafeProductionConfig()).toThrow(UnsafeProductionConfigError);
  });

  it("throws in production when RATE_LIMIT_STRATEGY=upstash is set but the Upstash credentials are missing", () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("DATABASE_URL", "postgresql://example");
    vi.stubEnv("AUTH_SECRET", VALID_SECRET);
    vi.stubEnv("NEXTAUTH_URL", "https://example.com");
    vi.stubEnv("RATE_LIMIT_STRATEGY", "upstash");
    vi.stubEnv("UPSTASH_REDIS_REST_URL", "");
    vi.stubEnv("UPSTASH_REDIS_REST_TOKEN", "");
    // Even acknowledging single-instance shouldn't help — "upstash" claims a
    // real shared limiter, so missing credentials must still fail.
    vi.stubEnv("RATE_LIMIT_ALLOW_SINGLE_INSTANCE", "true");
    expect(() => assertSafeProductionConfig()).toThrow(UnsafeProductionConfigError);
  });

  it("throws in production for an unrecognized RATE_LIMIT_STRATEGY value", () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("DATABASE_URL", "postgresql://example");
    vi.stubEnv("AUTH_SECRET", VALID_SECRET);
    vi.stubEnv("NEXTAUTH_URL", "https://example.com");
    vi.stubEnv("RATE_LIMIT_STRATEGY", "redis");
    expect(() => assertSafeProductionConfig()).toThrow(UnsafeProductionConfigError);
  });

  it("passes in production with Upstash fully configured", () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("DATABASE_URL", "postgresql://example");
    vi.stubEnv("AUTH_SECRET", VALID_SECRET);
    vi.stubEnv("NEXTAUTH_URL", "https://example.com");
    vi.stubEnv("DEBUG", "");
    vi.stubEnv("RATE_LIMIT_STRATEGY", "upstash");
    vi.stubEnv("UPSTASH_REDIS_REST_URL", "https://example.upstash.io");
    vi.stubEnv("UPSTASH_REDIS_REST_TOKEN", "test-token");
    expect(() => assertSafeProductionConfig()).not.toThrow();
  });

  it("passes in production with a fully valid configuration and single-instance rate limiting acknowledged", () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("DATABASE_URL", "postgresql://example");
    vi.stubEnv("AUTH_SECRET", VALID_SECRET);
    vi.stubEnv("NEXTAUTH_URL", "https://example.com");
    vi.stubEnv("DEBUG", "");
    vi.stubEnv("RATE_LIMIT_ALLOW_SINGLE_INSTANCE", "true");
    expect(() => assertSafeProductionConfig()).not.toThrow();
  });
});

describe("isMockFallbackAllowed", () => {
  it("is false in production even without a database configured", () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("DATABASE_URL", "");
    expect(isMockFallbackAllowed()).toBe(false);
  });

  it("is false outside production once a database is configured", () => {
    vi.stubEnv("NODE_ENV", "development");
    vi.stubEnv("DATABASE_URL", "postgresql://example");
    expect(isMockFallbackAllowed()).toBe(false);
  });

  it("is true only outside production with no database configured", () => {
    vi.stubEnv("NODE_ENV", "development");
    vi.stubEnv("DATABASE_URL", "");
    expect(isMockFallbackAllowed()).toBe(true);
  });
});

describe("devOtpAdapter (dev-only OTP delivery)", () => {
  it("throws instead of logging when NODE_ENV is production", async () => {
    vi.stubEnv("NODE_ENV", "production");
    await expect(devOtpAdapter.sendOtp("candidate@example.com", "123456")).rejects.toThrow();
  });

  it("logs (does not throw) outside production", async () => {
    vi.stubEnv("NODE_ENV", "development");
    await expect(devOtpAdapter.sendOtp("candidate@example.com", "123456")).resolves.toBeUndefined();
  });
});
