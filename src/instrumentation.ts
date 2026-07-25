// Next.js's supported startup hook (runs once per server instance, in both
// dev and prod). Used here to fail the server fast — before it serves any
// traffic — if it's about to run in production with an unsafe
// configuration (missing/placeholder secrets, missing database, etc).
// See src/server/production-guards.ts for the actual checks.
//
// Deliberately does NOT bootstrap the Admin user here. On Vercel, serverless
// functions are ephemeral and this hook's one-shot-per-instance semantics
// can't be relied on to run before every request that needs the Admin to
// exist (a cold-start DB hiccup silently skips it for that instance's
// lifetime). Admin bootstrap instead runs from the login path itself — see
// ensureBootstrapAdmin() in src/server/bootstrap-admin.ts, called from
// authorize() in src/auth.ts.
export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    const { assertSafeProductionConfig } = await import("@/server/production-guards");
    assertSafeProductionConfig();
  }
}
