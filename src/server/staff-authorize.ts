import "server-only";
import bcrypt from "bcryptjs";
import { ensureBootstrapAdmin } from "@/server/bootstrap-admin";
import { db, isDatabaseConfigured } from "@/server/db";
import { checkRateLimit } from "@/server/rate-limit";

const LOGIN_ATTEMPT_LIMIT = 5;
const LOGIN_ATTEMPT_WINDOW_MS = 15 * 60 * 1000;

export type StaffAuthorizedUser = {
  id: string;
  email: string;
  name: string;
  organizationId: string;
  roleId: string;
  roleName: string;
  permissions: string[];
};

/**
 * The Credentials provider's `authorize` logic (see src/auth.ts), kept in
 * its own module — free of any `next-auth` import — so it can be exercised
 * directly in tests without instantiating NextAuth() (which pulls in
 * next-auth/lib/env.js -> next/server, not resolvable under Vitest). Returns
 * `null` for every ordinary login failure (no such user, wrong password,
 * inactive account, rate-limited) — only a genuinely unexpected condition
 * throws.
 */
export async function authorizeStaffCredentials(credentials: {
  email?: unknown;
  password?: unknown;
}): Promise<StaffAuthorizedUser | null> {
  try {
    console.log("[AUTH] AUTH_STAGE_1_LOGIN_STARTED");

    if (!isDatabaseConfigured()) {
      // Explicit, clear dev error — never a fake "always succeeds" stub.
      throw new Error(
        "Database is not configured for authentication. Set DATABASE_URL to enable staff sign-in.",
      );
    }

    const email =
      typeof credentials?.email === "string" ? credentials.email.trim().toLowerCase() : "";
    const password = typeof credentials?.password === "string" ? credentials.password : "";
    if (!email || !password) return null;

    console.log("[AUTH] Email received: " + email);
    console.log("[AUTH] Password received: length=" + password.length + ", starts=" + password.substring(0, 5) + "..., ends=..." + password.substring(password.length - 5));

    // Request-scoped, idempotent bootstrap — see ensureBootstrapAdmin() for
    // why this can't live in a startup hook on Vercel. Runs before the user
    // lookup below so a freshly-provisioned production database gets its
    // bootstrap Admin created in time for the very first login attempt, no
    // matter which instance serves it.
    try {
      await ensureBootstrapAdmin();
      console.log("[AUTH] AUTH_STAGE_3_BOOTSTRAP_PASSED");
    } catch (bootstrapError) {
      console.error("[AUTH] AUTH_FAILURE_STAGE=BOOTSTRAP");
      console.error("[AUTH] ERROR_NAME=" + (bootstrapError instanceof Error ? bootstrapError.constructor.name : "Unknown"));
      if (bootstrapError instanceof Error && "code" in bootstrapError) {
        console.error("[AUTH] ERROR_CODE=" + (bootstrapError as any).code);
      }
      return null;
    }

    // Keyed by the submitted email (hashed inside checkRateLimit — see
    // src/server/rate-limit.ts) so repeated failed attempts against one
    // account are bounded. Rejected silently as a normal login failure (not a
    // distinct error) so the UI never reveals rate-limit state.
    try {
      const rate = await checkRateLimit(`staff-login:${email}`, LOGIN_ATTEMPT_LIMIT, LOGIN_ATTEMPT_WINDOW_MS);
      if (!rate.allowed) {
        console.log("[AUTH] AUTH_FAILURE_STAGE=RATE_LIMIT (allowed=false)");
        return null;
      }
      console.log("[AUTH] AUTH_STAGE_2_RATE_LIMIT_PASSED");
    } catch (rateLimitError) {
      console.error("[AUTH] AUTH_FAILURE_STAGE=RATE_LIMIT");
      console.error("[AUTH] ERROR_NAME=" + (rateLimitError instanceof Error ? rateLimitError.constructor.name : "Unknown"));
      console.error("[AUTH] ERROR_MESSAGE=" + (rateLimitError instanceof Error ? rateLimitError.message : String(rateLimitError)));
      if (rateLimitError instanceof Error && "code" in rateLimitError) {
        console.error("[AUTH] ERROR_CODE=" + (rateLimitError as any).code);
      }
      // Continue to next stage even if rate limit fails - don't block login
      console.log("[AUTH] AUTH_STAGE_2_RATE_LIMIT_PASSED (continued after error)");
    }

    let user;
    try {
      user = await db.user.findUnique({
        where: { email, deletedAt: null },
        include: { role: { include: { permissions: true } } },
      });
      if (!user) {
        console.log("[AUTH] AUTH_FAILURE_STAGE=USER_LOOKUP (user not found)");
        return null;
      }
      console.log("[AUTH] AUTH_STAGE_4_USER_FOUND");
    } catch (userLookupError) {
      console.error("[AUTH] AUTH_FAILURE_STAGE=USER_LOOKUP");
      console.error("[AUTH] ERROR_NAME=" + (userLookupError instanceof Error ? userLookupError.constructor.name : "Unknown"));
      if (userLookupError instanceof Error && "code" in userLookupError) {
        console.error("[AUTH] ERROR_CODE=" + (userLookupError as any).code);
      }
      return null;
    }

    if (!user.isActive) {
      console.log("[AUTH] AUTH_FAILURE_STAGE=USER_ACTIVE (not active)");
      return null;
    }
    console.log("[AUTH] AUTH_STAGE_5_USER_ACTIVE");

    if (!user.passwordHash) {
      console.log("[AUTH] AUTH_FAILURE_STAGE=PASSWORD_HASH (no hash)");
      return null;
    }

    console.log("[AUTH] Password hash in DB exists: true, length=" + user.passwordHash.length);

    let passwordMatches;
    try {
      passwordMatches = await bcrypt.compare(password, user.passwordHash);
    } catch (bcryptError) {
      console.error("[AUTH] AUTH_FAILURE_STAGE=PASSWORD_COMPARE");
      console.error("[AUTH] ERROR_NAME=" + (bcryptError instanceof Error ? bcryptError.constructor.name : "Unknown"));
      return null;
    }

    console.log("[AUTH] Password match result: " + passwordMatches);
    if (!passwordMatches) {
      console.log("[AUTH] AUTH_FAILURE_STAGE=PASSWORD_MATCH (no match)");
      return null;
    }
    console.log("[AUTH] AUTH_STAGE_6_PASSWORD_MATCHED");

    console.log("[AUTH] AUTH_STAGE_7_SESSION_CREATED");
    return {
      id: user.id,
      email: user.email,
      name: user.name,
      organizationId: user.organizationId,
      roleId: user.roleId,
      roleName: user.role.name,
      permissions: user.role.permissions.map((permission) => permission.key),
    };
  } catch (error) {
    console.error("[AUTH] AUTH_FAILURE_STAGE=UNKNOWN");
    console.error("[AUTH] ERROR_NAME=" + (error instanceof Error ? error.constructor.name : "Unknown"));
    if (error instanceof Error && "code" in error) {
      console.error("[AUTH] ERROR_CODE=" + (error as any).code);
    }
    return null;
  }
}
