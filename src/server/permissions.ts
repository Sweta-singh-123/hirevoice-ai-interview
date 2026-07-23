import "server-only";
import { auth } from "@/auth";
import { DatabaseNotConfiguredError, isDatabaseConfigured } from "./db";
import type { PermissionKey } from "./permission-map";

export class UnauthorizedError extends Error {
  constructor(message = "You must be signed in to perform this action.") {
    super(message);
    this.name = "UnauthorizedError";
  }
}

export class ForbiddenError extends Error {
  constructor(message = "You do not have permission to perform this action.") {
    super(message);
    this.name = "ForbiddenError";
  }
}

/**
 * Re-checks the session and required permission on the server for every
 * server action. Permission comes only from the server-derived session
 * (populated from User -> Role -> Permission in src/auth.ts) — a
 * client-submitted role or permission value is never trusted.
 */
export async function requireStaffSession(permissionKey?: PermissionKey | string) {
  // Checked first and deliberately: with no database, no staff session could
  // ever have been created either, so this keeps the error message honest
  // and actionable ("configure a database") instead of a confusing
  // "unauthorized" for something that isn't the caller's fault.
  if (!isDatabaseConfigured()) {
    throw new DatabaseNotConfiguredError();
  }

  const session = await auth();

  if (!session?.user) {
    throw new UnauthorizedError();
  }

  if (permissionKey && !session.user.permissions.includes(permissionKey)) {
    throw new ForbiddenError();
  }

  return session;
}

/**
 * Same as requireStaffSession, but also resolves the caller's
 * organizationId from the server-derived session — never from a
 * client-submitted value — for use in every organization-scoped query or
 * write. Throws UnauthorizedError if a session somehow has no organization
 * (should not happen for a real staff account, but fails safe rather than
 * scoping a query to an empty/undefined org).
 */
export async function requireOrgSession(permissionKey?: PermissionKey | string) {
  const session = await requireStaffSession(permissionKey);

  if (!session.user.organizationId) {
    throw new UnauthorizedError("Your account is not associated with an organization.");
  }

  return { session, organizationId: session.user.organizationId };
}
