import "server-only";
import { db } from "@/server/db";
import { isDatabaseConfigured, isMockFallbackAllowed, ProductionConfigurationError } from "@/server/env";
import { requireOrgSession } from "@/server/permissions";
import { hiringManagers, recruiters } from "@/lib/mock-data";

export type StaffOption = {
  id: string;
  name: string;
};

function mockStaffOptions(): StaffOption[] {
  const names = Array.from(new Set([...recruiters, ...hiringManagers]));
  return names.map((name) => ({ id: `mock-${name}`, name }));
}

/**
 * Real staff users for recruiter/hiring-manager/interviewer dropdowns,
 * scoped to the caller's own organization and optionally filtered to only
 * users whose role grants a given permission key (e.g. "interview:schedule").
 * Falls back to the mock name lists — with synthetic, clearly-non-UUID ids —
 * only when that fallback is allowed (never in production).
 */
export async function getStaffOptions(permissionKey?: string): Promise<StaffOption[]> {
  if (!isDatabaseConfigured()) {
    if (isMockFallbackAllowed()) return mockStaffOptions();
    throw new ProductionConfigurationError("Database is not configured.");
  }

  const { organizationId } = await requireOrgSession();

  try {
    const users = await db.user.findMany({
      where: {
        organizationId,
        deletedAt: null,
        isActive: true,
        ...(permissionKey
          ? { role: { permissions: { some: { key: permissionKey } } } }
          : {}),
      },
      select: { id: true, name: true },
      orderBy: { name: "asc" },
    });

    return users.map((user) => ({ id: user.id, name: user.name }));
  } catch (error) {
    if (isMockFallbackAllowed()) {
      console.error("[data/staff] falling back to mock data", error);
      return mockStaffOptions();
    }
    throw error;
  }
}
