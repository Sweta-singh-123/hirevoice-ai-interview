import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import bcrypt from "bcryptjs";
import { authConfig } from "@/auth.config";
import { appendAuditLog } from "@/server/audit";
import { db, isDatabaseConfigured } from "@/server/db";
import { checkRateLimit } from "@/server/rate-limit";

const LOGIN_ATTEMPT_LIMIT = 5;
const LOGIN_ATTEMPT_WINDOW_MS = 15 * 60 * 1000;

// Staff authentication only. Candidate access is handled entirely by
// src/server/candidate-verification.ts (UID + email + OTP + consent) and
// never produces an Auth.js session — the two are architecturally separate,
// so there is no path from candidate access to staff dashboard access.
//
// Credentials providers in Auth.js only support JWT sessions (not database
// sessions), since there is no OAuth-style account-linking step to hang a
// database session off of. That's why this uses `session: { strategy: "jwt" }`
// rather than a Prisma-backed session store.
//
// This full config (with the Prisma/bcrypt-backed Credentials provider) must
// never be imported from middleware.ts — it can't run in the Edge Runtime.
// middleware.ts uses the separate edge-safe `authConfig` from auth.config.ts.
export const { handlers, auth, signIn, signOut } = NextAuth({
  ...authConfig,
  secret: process.env.AUTH_SECRET,
  providers: [
    Credentials({
      name: "Credentials",
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" },
      },
      async authorize(credentials) {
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

        // Keyed by the submitted email (hashed inside checkRateLimit — see
        // src/server/rate-limit.ts) so repeated failed attempts against one
        // account are bounded. Rejected silently as a normal login failure
        // (not a distinct error) so the UI never reveals rate-limit state.
        const rate = await checkRateLimit(
          `staff-login:${email}`,
          LOGIN_ATTEMPT_LIMIT,
          LOGIN_ATTEMPT_WINDOW_MS,
        );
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
      },
    }),
  ],
  callbacks: {
    ...authConfig.callbacks,
    async jwt({ token, user }) {
      if (user) {
        token.organizationId = user.organizationId;
        token.roleId = user.roleId;
        token.roleName = user.roleName;
        token.permissions = user.permissions;
      }
      return token;
    },
    async session({ session, token }) {
      session.user.id = token.sub ?? "";
      session.user.organizationId = token.organizationId ?? "";
      session.user.roleId = token.roleId;
      session.user.roleName = token.roleName;
      session.user.permissions = token.permissions ?? [];
      return session;
    },
  },
  events: {
    async signIn({ user }) {
      if (!user.id) return;
      await appendAuditLog({
        organizationId: user.organizationId,
        actorId: user.id,
        action: "auth.login",
        entityType: "User",
        entityId: user.id,
      });
    },
    async signOut(message) {
      const userId = "token" in message ? message.token?.sub : undefined;
      const organizationId = "token" in message ? message.token?.organizationId : undefined;
      if (!userId) return;
      await appendAuditLog({
        organizationId,
        actorId: userId,
        action: "auth.logout",
        entityType: "User",
        entityId: userId,
      });
    },
  },
});
