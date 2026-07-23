/**
 * Deliberately its own tiny module with zero Prisma imports. src/proxy.ts
 * (Next's Edge Runtime) needs `isDatabaseConfigured()` to decide whether to
 * enforce the dashboard route guard, but cannot import src/server/db.ts —
 * that file pulls in the generated Prisma client, which uses Node.js APIs
 * the Edge Runtime doesn't support.
 */
export function isDatabaseConfigured(): boolean {
  return Boolean(process.env.DATABASE_URL);
}

export function isProduction(): boolean {
  return process.env.NODE_ENV === "production";
}

/**
 * Mock/demo fallback (static mock data instead of a real query, or a fake
 * "success" instead of a real write) is a development convenience only.
 * Production must never silently serve fabricated data — it should fail
 * loudly instead. See src/server/production-guards.ts for the startup-time
 * version of this same rule.
 */
export function isMockFallbackAllowed(): boolean {
  return !isDatabaseConfigured() && !isProduction();
}

export class ProductionConfigurationError extends Error {
  constructor(message: string) {
    super(`Production configuration error: ${message}`);
    this.name = "ProductionConfigurationError";
  }
}
