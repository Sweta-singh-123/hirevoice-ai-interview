import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import { authConfig } from "@/auth.config";
import { appendAuditLog } from "@/server/audit";
import { authorizeStaffCredentials } from "@/server/staff-authorize";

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
      authorize: authorizeStaffCredentials,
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
