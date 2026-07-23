import NextAuth from "next-auth";
import { authConfig } from "@/auth.config";

// Next.js 16 renamed the "middleware" file convention to "proxy" — this file
// must live at src/proxy.ts (not the project root) since the app uses a src/
// directory, and must export the bare `auth` result directly (not wrapped in
// an extra callback) for authConfig's `authorized` callback to control
// redirects automatically.
//
// Built from the edge-safe authConfig (no providers, no Prisma/bcrypt)
// rather than importing the full auth from src/auth.ts — Prisma's generated
// client uses Node.js APIs the Edge Runtime this file executes in does not
// support. Every server action also re-verifies the session and permission
// itself as defense in depth, independent of this route protection.
export const { auth } = NextAuth(authConfig);

export default auth;

export const config = {
  matcher: ["/dashboard/:path*"],
};
