import "server-only";
import { DatabaseNotConfiguredError } from "./db";
import { ForbiddenError, UnauthorizedError } from "./permissions";
import { RecordNotFoundError } from "./org-scope";

export type ActionResult<T> =
  | { ok: true; data: T }
  | { ok: false; error: string; code?: "DB_NOT_CONFIGURED" };

/**
 * Converts a caught error into a friendly, typed action result. Known error
 * types (missing DB config, missing session, missing permission, scoped
 * record not found) surface their real message; anything unexpected is
 * logged server-side and reduced to a generic message so internals — raw
 * Prisma/SQL errors included — never leak to the client.
 *
 * `code: "DB_NOT_CONFIGURED"` lets client components distinguish "there is
 * no database yet" from a real validation/permission failure, so forms can
 * fall back to mock-only behavior instead of showing a scary raw error.
 */
export function toActionError<T>(error: unknown): ActionResult<T> {
  if (error instanceof DatabaseNotConfiguredError) {
    return { ok: false, error: error.message, code: "DB_NOT_CONFIGURED" };
  }

  if (
    error instanceof UnauthorizedError ||
    error instanceof ForbiddenError ||
    error instanceof RecordNotFoundError
  ) {
    return { ok: false, error: error.message };
  }

  console.error("[action] unexpected error", error);
  return { ok: false, error: "Something went wrong. Please try again." };
}
