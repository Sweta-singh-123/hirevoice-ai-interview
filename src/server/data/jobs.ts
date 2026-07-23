import "server-only";
import { db } from "@/server/db";
import { isDatabaseConfigured, isMockFallbackAllowed, ProductionConfigurationError } from "@/server/env";
import { requireOrgSession } from "@/server/permissions";
import { PERMISSIONS } from "@/server/permission-map";
import { jobs as mockJobs } from "@/lib/mock-data";
import type { Job as MockJob } from "@/lib/mock-data";
import {
  EMPLOYMENT_TYPE_MAP,
  EXPERIENCE_LEVEL_MAP,
  JOB_STATUS_MAP,
  WORK_ARRANGEMENT_MAP,
  formatDisplayDate,
} from "./enum-maps";

/**
 * Reads jobs from Postgres when DATABASE_URL is configured, falling back to
 * the static mock data only when that fallback is allowed (never in
 * production — see isMockFallbackAllowed). Scoped to the caller's own
 * organization, resolved server-side from the session.
 */
export async function getJobs(): Promise<MockJob[]> {
  if (!isDatabaseConfigured()) {
    if (isMockFallbackAllowed()) return mockJobs;
    throw new ProductionConfigurationError("Database is not configured.");
  }

  const { organizationId } = await requireOrgSession(PERMISSIONS.JOB_VIEW);

  try {
    const rows = await db.job.findMany({
      where: { organizationId, deletedAt: null },
      include: { hiringManager: true, recruiter: true, applications: true },
      orderBy: { createdAt: "desc" },
    });

    return rows.map((row) => ({
      id: row.id,
      title: row.title,
      department: row.department,
      location: row.location,
      employmentType: EMPLOYMENT_TYPE_MAP[row.employmentType],
      workArrangement: WORK_ARRANGEMENT_MAP[row.workArrangement],
      experienceLevel: EXPERIENCE_LEVEL_MAP[row.experienceLevel],
      status: JOB_STATUS_MAP[row.status],
      candidateCount: row.applications.length,
      openings: row.openings,
      hiringManager: row.hiringManager?.name ?? "Unassigned",
      recruiter: row.recruiter?.name ?? "Unassigned",
      createdDate: formatDisplayDate(row.createdAt),
    }));
  } catch (error) {
    if (isMockFallbackAllowed()) {
      console.error("[data/jobs] falling back to mock data", error);
      return mockJobs;
    }
    throw error;
  }
}
