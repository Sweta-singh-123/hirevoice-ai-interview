import "server-only";
import { isProduction } from "./env";
import { getConfiguredRateLimitStrategy, isUpstashConfigured } from "./rate-limit";

const PLACEHOLDER_SECRETS = new Set([
  "replace-with-a-random-32-byte-base64-secret",
  "dev-only-test-secret-not-for-production-use-1234567890",
  "changeme",
  "secret",
  "",
]);

export class UnsafeProductionConfigError extends Error {
  constructor(problems: string[]) {
    super(`Refusing to start in production with an unsafe configuration:\n- ${problems.join("\n- ")}`);
    this.name = "UnsafeProductionConfigError";
  }
}

/**
 * Fails fast (throws) if NODE_ENV=production but the deployment is
 * configured unsafely. Called once at process startup from
 * src/instrumentation.ts (Next.js's supported startup hook), so a
 * misconfigured production deployment refuses to serve traffic rather than
 * silently running with, e.g., a placeholder secret or no database.
 *
 * One related protection is enforced structurally elsewhere rather than
 * checked here, because there's nothing meaningful to check at runtime:
 * - The dev-only OTP console adapter throws if ever invoked with
 *   NODE_ENV=production (src/server/otp-adapter.dev.ts) — a call-site
 *   guarantee, not a startup condition.
 *
 * Two more ARE checked here, since each depends on more than just NODE_ENV:
 * - Mock-data fallback is impossible in production by construction
 *   (src/server/env.ts's isMockFallbackAllowed()), but there's nothing to
 *   assert about it here beyond DATABASE_URL, which is already checked below.
 * - Rate limiting (src/server/rate-limit.ts) is in-memory only — production
 *   must either configure a real shared-store strategy or explicitly
 *   acknowledge running as a single instance; it is never silently allowed.
 */
export function assertSafeProductionConfig(): void {
  if (!isProduction()) return;

  const problems: string[] = [];

  if (!process.env.DATABASE_URL) {
    problems.push("DATABASE_URL is not set — production must not run without a real database.");
  }

  const authSecret = process.env.AUTH_SECRET ?? "";
  if (!authSecret) {
    problems.push("AUTH_SECRET is not set.");
  } else {
    if (authSecret.length < 32) {
      problems.push("AUTH_SECRET is shorter than 32 characters.");
    }
    if (PLACEHOLDER_SECRETS.has(authSecret.trim().toLowerCase())) {
      problems.push("AUTH_SECRET is still set to a placeholder/example value.");
    }
  }

  if (process.env.NEXTAUTH_URL && !process.env.NEXTAUTH_URL.startsWith("https://")) {
    problems.push(
      "NEXTAUTH_URL does not start with https:// — required for secure, production-grade cookies.",
    );
  }

  if (process.env.DEBUG === "true" || process.env.DEBUG === "1") {
    problems.push("DEBUG logging is enabled.");
  }

  try {
    const rateLimitStrategy = getConfiguredRateLimitStrategy();
    if (rateLimitStrategy === "upstash") {
      if (!isUpstashConfigured()) {
        problems.push(
          "RATE_LIMIT_STRATEGY=upstash is set, but UPSTASH_REDIS_REST_URL and/or " +
            "UPSTASH_REDIS_REST_TOKEN are missing.",
        );
      }
    } else if (process.env.RATE_LIMIT_ALLOW_SINGLE_INSTANCE !== "true") {
      problems.push(
        "Rate limiting is in-memory, which is not safe for a horizontally scaled deployment (each " +
          "instance would enforce its own independent limit). Set RATE_LIMIT_STRATEGY=upstash with " +
          "UPSTASH_REDIS_REST_URL/UPSTASH_REDIS_REST_TOKEN configured, or set " +
          "RATE_LIMIT_ALLOW_SINGLE_INSTANCE=true to explicitly acknowledge and accept this for a " +
          "genuinely single-instance deployment.",
      );
    }
  } catch (error) {
    problems.push(error instanceof Error ? error.message : "Invalid RATE_LIMIT_STRATEGY.");
  }

  if (problems.length > 0) {
    throw new UnsafeProductionConfigError(problems);
  }
}
