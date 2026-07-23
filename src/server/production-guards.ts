import "server-only";
import { isProduction } from "./env";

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
 * Two related protections are enforced structurally elsewhere rather than
 * checked here, because there's nothing meaningful to check at runtime:
 * - The dev-only OTP console adapter throws if ever invoked with
 *   NODE_ENV=production (src/server/otp-adapter.dev.ts) — a call-site
 *   guarantee, not a startup condition.
 * - Mock-data fallback is defined to be impossible in production
 *   (src/server/env.ts's isMockFallbackAllowed()) — a function of
 *   NODE_ENV, not a separate flag that could be left on by accident.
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

  if (problems.length > 0) {
    throw new UnsafeProductionConfigError(problems);
  }
}
