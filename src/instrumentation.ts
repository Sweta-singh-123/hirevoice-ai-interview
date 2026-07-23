// Next.js's supported startup hook (runs once per server instance, in both
// dev and prod). Used here to fail the server fast — before it serves any
// traffic — if it's about to run in production with an unsafe
// configuration (missing/placeholder secrets, missing database, etc).
// See src/server/production-guards.ts for the actual checks.
export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    const { assertSafeProductionConfig } = await import("@/server/production-guards");
    assertSafeProductionConfig();
  }
}
