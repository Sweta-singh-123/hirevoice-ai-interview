import "server-only";
import { db } from "@/server/db";
import { requireOrgSession } from "@/server/permissions";
import { PERMISSIONS } from "@/server/permission-map";

export type StaffRow = {
  id: string;
  name: string;
  email: string;
  roleName: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
};

/**
 * Full staff roster for the caller's own organization. Requires
 * user:manage — requireOrgSession throws DatabaseNotConfiguredError,
 * UnauthorizedError, or ForbiddenError as appropriate before any query
 * runs, so this never silently returns another organization's staff or a
 * mock fallback: unlike Jobs/Candidates, faking staff/credential data would
 * be actively wrong, not just cosmetic.
 *
 * passwordHash is never selected, so it can never leak into a page prop or
 * API response by accident.
 */
export async function getStaffList(): Promise<StaffRow[]> {
  const { organizationId } = await requireOrgSession(PERMISSIONS.USER_MANAGE);

  const rows = await db.user.findMany({
    where: { organizationId, deletedAt: null },
    select: {
      id: true,
      name: true,
      email: true,
      isActive: true,
      createdAt: true,
      updatedAt: true,
      role: { select: { name: true } },
    },
    orderBy: { createdAt: "desc" },
  });

  return rows.map((row) => ({
    id: row.id,
    name: row.name,
    email: row.email,
    roleName: row.role.name,
    isActive: row.isActive,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  }));
}
