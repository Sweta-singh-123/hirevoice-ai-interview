/**
 * Staff authentication guards for dashboard access.
 * Validates NextAuth JWT session and organization scoping.
 */

import "server-only";

import { auth } from "@/auth";
import { redirect } from "next/navigation";

/**
 * Require a valid staff session.
 * Returns user ID and organization ID if valid, otherwise redirects to login.
 */
export async function requireStaffSession(): Promise<{
  userId: string;
  organizationId: string;
}> {
  const session = await auth();

  if (!session || !session.user || !session.user.id) {
    redirect("/staff/login");
  }

  const userId = session.user.id;
  const organizationId = session.user.organizationId;

  if (!organizationId) {
    redirect("/staff/login");
  }

  return {
    userId,
    organizationId,
  };
}

/**
 * Get staff session without redirecting (for optional auth).
 */
export async function getStaffSession(): Promise<{
  userId: string;
  organizationId: string;
} | null> {
  const session = await auth();

  if (!session || !session.user || !session.user.id) {
    return null;
  }

  return {
    userId: session.user.id,
    organizationId: session.user.organizationId,
  };
}
