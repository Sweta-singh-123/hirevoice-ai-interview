import "server-only";
import bcrypt from "bcryptjs";
import { db } from "@/server/db";
import { appendAuditLog } from "@/server/audit";
import { ALL_PERMISSIONS, PERMISSIONS, ROLE_PERMISSIONS } from "@/server/permission-map";
import { STAFF_ROLE_VALUES } from "@/server/staff-roles";
import type { StaffRoleName } from "@/server/staff-roles";

const PERMISSION_DESCRIPTIONS: Record<string, string> = {
  [PERMISSIONS.JOB_CREATE]: "Create job postings",
  [PERMISSIONS.JOB_UPDATE]: "Edit existing job postings",
  [PERMISSIONS.JOB_VIEW]: "View job postings",
  [PERMISSIONS.CANDIDATE_CREATE]: "Add candidates",
  [PERMISSIONS.CANDIDATE_VIEW]: "View candidate profiles",
  [PERMISSIONS.INTERVIEW_SCHEDULE]: "Schedule interviews and generate UIDs",
  [PERMISSIONS.INTERVIEW_VIEW]: "View and search interviews",
  [PERMISSIONS.INTERVIEW_REVIEW]: "Review interview transcripts and evidence reports",
  [PERMISSIONS.DECISION_SAVE]: "Record human hiring decisions",
  [PERMISSIONS.NOTE_SAVE]: "Add recruiter notes",
  [PERMISSIONS.USER_MANAGE]: "Manage staff users and role assignments",
  [PERMISSIONS.AUDIT_VIEW]: "View the organization's audit log",
};

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// Prisma's unique-constraint violation code. Used to treat a concurrent
// bootstrap race (two requests both finding no Admin and both trying to
// create one) as a no-op rather than a crash.
const PRISMA_UNIQUE_CONSTRAINT_VIOLATION = "P2002";

function isUniqueConstraintViolation(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    (error as { code?: unknown }).code === PRISMA_UNIQUE_CONSTRAINT_VIOLATION
  );
}

/**
 * Upserts exactly the 3 roles Staff Management assigns (see
 * src/server/staff-roles.ts) plus their permissions, so createStaffMember
 * and the bootstrap Admin can always resolve a roleId even on a freshly
 * migrated database where `npx prisma db seed` was never run. Idempotent —
 * safe to call on every invocation.
 */
export async function ensureStaffRolesSeeded(): Promise<void> {
  const permissions = await Promise.all(
    ALL_PERMISSIONS.map((key) =>
      db.permission.upsert({
        where: { key },
        update: { description: PERMISSION_DESCRIPTIONS[key] },
        create: { key, description: PERMISSION_DESCRIPTIONS[key] },
      }),
    ),
  );
  const permissionsByKey = new Map(permissions.map((permission) => [permission.key, permission]));

  for (const roleName of STAFF_ROLE_VALUES) {
    const permissionKeys = ROLE_PERMISSIONS[roleName as StaffRoleName];
    const permissionIds = permissionKeys
      .map((key) => permissionsByKey.get(key)?.id)
      .filter((id): id is string => Boolean(id));

    await db.role.upsert({
      where: { name: roleName },
      update: { permissions: { set: permissionIds.map((id) => ({ id })) } },
      create: {
        name: roleName,
        description: `${roleName} role.`,
        permissions: { connect: permissionIds.map((id) => ({ id })) },
      },
    });
  }
}

/**
 * Creates the bootstrap Admin (HR Admin role) staff user from
 * ADMIN_NAME/ADMIN_EMAIL/ADMIN_PASSWORD env vars, only if no user with that
 * exact ADMIN_EMAIL already exists — that single check (not "does any Admin
 * exist") is what makes this idempotent and duplicate-safe per-email, and
 * lets it run on every login attempt without ever creating a second account.
 * Never overwrites or hardcodes credentials — every value comes from the
 * environment. Logs presence/absence of each signal but never the password
 * or its hash. Never throws for ordinary misconfiguration (missing/invalid
 * env vars) — only a real database error propagates, so the caller can
 * decide whether to retry on the next request.
 */
async function ensureInitialAdminExists(): Promise<void> {
  const hasName = Boolean(process.env.ADMIN_NAME?.trim());
  const hasEmail = Boolean(process.env.ADMIN_EMAIL?.trim());
  const hasPassword = Boolean(process.env.ADMIN_PASSWORD);
  console.log(
    `[bootstrap-admin] env check — ADMIN_NAME present: ${hasName}, ADMIN_EMAIL present: ${hasEmail}, ` +
      `ADMIN_PASSWORD present: ${hasPassword}`,
  );

  if (!hasName || !hasEmail || !hasPassword) {
    console.warn(
      "[bootstrap-admin] ADMIN_NAME/ADMIN_EMAIL/ADMIN_PASSWORD are not fully set — skipping " +
        "automatic Admin creation. Set all three env vars to enable it.",
    );
    return;
  }

  const name = process.env.ADMIN_NAME!.trim();
  const email = process.env.ADMIN_EMAIL!.trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD!;

  if (!emailPattern.test(email)) {
    console.warn("[bootstrap-admin] ADMIN_EMAIL is not a valid email address — skipping.");
    return;
  }
  if (password.length < 8) {
    console.warn("[bootstrap-admin] ADMIN_PASSWORD must be at least 8 characters — skipping.");
    return;
  }

  // Matched on email alone (regardless of isActive/deletedAt/role) so an
  // inactive or soft-deleted account with this email is never mistaken for
  // "no Admin exists" and doesn't trigger a duplicate-create attempt.
  const existing = await db.user.findUnique({ where: { email }, select: { id: true, isActive: true } });
  console.log(`[bootstrap-admin] Admin already exists for ADMIN_EMAIL: ${Boolean(existing)}`);
  if (existing) {
    return;
  }

  const role = await db.role.findUniqueOrThrow({ where: { name: "HR Admin" } });

  let organization = await db.organization.findFirst({ orderBy: { createdAt: "asc" } });
  if (!organization) {
    organization = await db.organization.create({
      data: { name: process.env.ADMIN_ORG_NAME?.trim() || "Default Organization" },
    });
  }

  const passwordHash = await bcrypt.hash(password, 10);

  let admin;
  try {
    admin = await db.user.create({
      data: {
        organizationId: organization.id,
        email,
        name,
        passwordHash,
        roleId: role.id,
        isActive: true,
      },
    });
  } catch (error) {
    if (isUniqueConstraintViolation(error)) {
      // Another concurrent request created it first — not an error.
      console.log(
        "[bootstrap-admin] Admin for ADMIN_EMAIL was created by a concurrent request — skipping.",
      );
      return;
    }
    throw error;
  }

  await appendAuditLog({
    organizationId: organization.id,
    actorId: admin.id,
    actorLabel: "System (bootstrap)",
    action: "staff.bootstrap_admin_created",
    entityType: "User",
    entityId: admin.id,
  });

  console.log(`[bootstrap-admin] Created bootstrap Admin user (created: true).`);
}

// Memoizes the bootstrap so it runs at most once per warm serverless
// instance on the happy path, instead of hitting the database on every
// single login attempt. A failure clears the cache so the very next request
// retries — a transient DB hiccup during one login must not permanently
// lock that instance out of ever bootstrapping the Admin.
let bootstrapPromise: Promise<void> | null = null;

async function runBootstrap(): Promise<void> {
  await ensureStaffRolesSeeded();
  await ensureInitialAdminExists();
}

/**
 * Called from the login path itself (src/auth.ts `authorize()`), request by
 * request, rather than from a long-running server-startup hook — Vercel's
 * serverless functions are ephemeral and don't guarantee a startup hook runs
 * reliably before every request that needs it. Safe to call unconditionally
 * on every login attempt: cheap no-op once the Admin already exists, and
 * self-heals if an earlier attempt failed (e.g. a transient DB error).
 */
export function ensureBootstrapAdmin(): Promise<void> {
  if (!bootstrapPromise) {
    bootstrapPromise = runBootstrap().catch((error) => {
      bootstrapPromise = null;
      console.error("[bootstrap-admin] Failed to bootstrap staff roles/admin user", error);
    });
  }
  return bootstrapPromise;
}

/** Test-only: forces the next ensureBootstrapAdmin() call to re-run instead of reusing a cached result. */
export function resetBootstrapAdminCacheForTests(): void {
  bootstrapPromise = null;
}
