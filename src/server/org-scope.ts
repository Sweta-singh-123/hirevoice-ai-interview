import "server-only";

/**
 * Thrown whenever a lookup scoped by organizationId finds nothing. Because
 * every scoped query filters by organizationId directly in its `where`
 * clause (not as a check performed after an unscoped fetch), this single
 * error covers both "doesn't exist" and "exists but belongs to another
 * organization" — the two cases are indistinguishable to the caller by
 * design, so a cross-org probe learns nothing about what does or doesn't
 * exist in a different tenant.
 */
export class RecordNotFoundError extends Error {
  constructor(entityName = "record") {
    super(`This ${entityName} could not be found.`);
    this.name = "RecordNotFoundError";
  }
}
