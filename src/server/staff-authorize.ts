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

  // Request-scoped, idempotent bootstrap — see ensureBootstrapAdmin() for
  // why this can't live in a startup hook on Vercel. Runs before the user
  // lookup below so a freshly-provisioned production database gets its
  // bootstrap Admin created in time for the very first login attempt, no
  // matter which instance serves it.
  await ensureBootstrapAdmin();

  // Keyed by the submitted email (hashed inside checkRateLimit — see
  // src/server/rate-limit.ts) so repeated failed attempts against one
  // account are bounded. Rejected silently as a normal login failure (not a
  // distinct error) so the UI never reveals rate-limit state.
  const rate = await checkRateLimit(`staff-login:${email}`, LOGIN_ATTEMPT_LIMIT, LOGIN_ATTEMPT_WINDOW_MS);
  if (!rate.allowed) return null;

  const user = await db.user.findUnique({
    where: { email, deletedAt: null },
    include: { role: { include: { permissions: true } } },
  });

  if (!user || !user.isActive || !user.passwordHash) return null;

  const passwordMatches = await bcrypt.compare(password, user.passwordHash);
  if (!passwordMatches) return null;

  return {
    id: user.id,
    email: user.email,
    name: user.name,
    organizationId: user.organizationId,
    roleId: user.roleId,
    roleName: user.role.name,
    permissions: user.role.permissions.map((permission) => permission.key),
  };
}
