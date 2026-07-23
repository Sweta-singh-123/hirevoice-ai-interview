import type { NextAuthConfig } from "next-auth";
import { isDatabaseConfigured } from "@/server/env";

// Edge-safe subset of the Auth.js config: no providers (so nothing here
// needs bcrypt/Prisma, which can't run in the Edge Runtime that
// middleware.ts executes in). The full config with the Credentials
// provider lives in src/auth.ts and is only ever imported by server-side
// code (route handlers, server actions, server components).
export const authConfig = {
  pages: {
    signIn: "/staff/login",
  },
  session: { strategy: "jwt" },
  providers: [],
  callbacks: {
    authorized({ auth, request }) {
      const isDashboardRoute = request.nextUrl.pathname.startsWith("/dashboard");
      if (!isDashboardRoute) return true;

      // No database means no one could ever have a real staff session
      // anyway — keep the dashboard mock UI browsable rather than locking
      // it behind a login nobody can complete, consistent with every other
      // mock-only fallback in this app. Once a real database is connected,
      // this check is false and the redirect-to-login guard applies for real.
      if (!isDatabaseConfigured()) return true;

      return Boolean(auth?.user);
    },
  },
} satisfies NextAuthConfig;
