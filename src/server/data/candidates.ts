import "server-only";
import { db } from "@/server/db";
import { isDatabaseConfigured, isMockFallbackAllowed, ProductionConfigurationError } from "@/server/env";
import { requireOrgSession } from "@/server/permissions";
import { PERMISSIONS } from "@/server/permission-map";
import { candidates as mockCandidates } from "@/lib/mock-data";
import type { Candidate as MockCandidate } from "@/lib/mock-data";
import { CANDIDATE_STAGE_MAP, INTERVIEW_STATUS_MAP, formatDisplayDate } from "./enum-maps";

/**
 * Reads candidates from Postgres when DATABASE_URL is configured, falling
 * back to the static mock data only when that fallback is allowed (never in
 * production). Scoped to the caller's own organization, resolved
 * server-side from the session. A candidate's "current" stage and interview
 * status are taken from their most recently created application.
 */
export async function getCandidates(): Promise<MockCandidate[]> {
  if (!isDatabaseConfigured()) {
    if (isMockFallbackAllowed()) return mockCandidates;
    throw new ProductionConfigurationError("Database is not configured.");
  }

  const { organizationId } = await requireOrgSession(PERMISSIONS.CANDIDATE_VIEW);

  try {
    const rows = await db.candidate.findMany({
      where: { organizationId, deletedAt: null },
      include: {
        applications: {
          include: {
            job: true,
            recruiter: true,
            interviews: { orderBy: { createdAt: "desc" }, take: 1 },
          },
          orderBy: { appliedAt: "desc" },
          take: 1,
        },
      },
      orderBy: { createdAt: "desc" },
    });

    return rows.map((row) => {
      const application = row.applications[0];
      const latestInterview = application?.interviews[0];

      return {
        id: row.id,
        name: row.fullName,
        email: row.email,
        phone: row.phone ?? "",
        location: row.location ?? "",
        appliedRole: application?.job.title ?? "—",
        jobId: application?.jobId ?? "",
        experience: row.experienceSummary ?? "—",
        skills: row.skills,
        stage: application ? CANDIDATE_STAGE_MAP[application.stage] : "Applied",
        interviewStatus: latestInterview
          ? INTERVIEW_STATUS_MAP[latestInterview.status]
          : "Not Scheduled",
        recruiter: application?.recruiter?.name ?? "Unassigned",
        source: row.source ?? "—",
        appliedDate: application ? formatDisplayDate(application.appliedAt) : formatDisplayDate(row.createdAt),
      };
    });
  } catch (error) {
    if (isMockFallbackAllowed()) {
      console.error("[data/candidates] falling back to mock data", error);
      return mockCandidates;
    }
    throw error;
  }
}
