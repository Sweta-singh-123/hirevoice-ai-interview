import "server-only";
import { db } from "@/server/db";
import { isDatabaseConfigured, isMockFallbackAllowed, ProductionConfigurationError } from "@/server/env";
import { requireOrgSession } from "@/server/permissions";
import { PERMISSIONS } from "@/server/permission-map";
import { interviews as mockInterviews } from "@/lib/mock-data";
import type { Interview as MockInterview } from "@/lib/mock-data";
import {
  INTERVIEW_STATUS_MAP,
  INTERVIEW_TYPE_MAP,
  INVITATION_STATUS_MAP,
  formatDisplayDate,
} from "./enum-maps";

/**
 * Reads interviews from Postgres when DATABASE_URL is configured, falling
 * back to the static mock data only when that fallback is allowed (never in
 * production). Scoped to the caller's own organization, resolved
 * server-side from the session.
 *
 * invitationStatus is derived from the real Invitation relation. There is no
 * device-check data model in this schema yet (no candidate ever completed a
 * real system check), so deviceCheckStatus stays an honest "Not performed"
 * placeholder rather than a fabricated derivation — flagged as a known
 * follow-up, not silently invented.
 */
export async function getInterviews(): Promise<MockInterview[]> {
  if (!isDatabaseConfigured()) {
    if (isMockFallbackAllowed()) return mockInterviews;
    throw new ProductionConfigurationError("Database is not configured.");
  }

  const { organizationId } = await requireOrgSession(PERMISSIONS.INTERVIEW_VIEW);

  try {
    const rows = await db.interview.findMany({
      where: { organizationId, deletedAt: null },
      include: {
        uid: true,
        interviewer: true,
        application: { include: { candidate: true, job: true } },
        invitations: { orderBy: { createdAt: "desc" }, take: 1 },
      },
      orderBy: { scheduledAt: "desc" },
    });

    return rows.map((row) => ({
      id: row.id,
      uid: row.uid?.uid ?? "—",
      candidate: row.application.candidate.fullName,
      candidateId: row.application.candidateId,
      job: row.application.job.title,
      jobId: row.application.jobId,
      type: INTERVIEW_TYPE_MAP[row.type],
      date: row.scheduledAt ? formatDisplayDate(row.scheduledAt) : "—",
      time: row.scheduledAt
        ? row.scheduledAt.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" })
        : "—",
      status: INTERVIEW_STATUS_MAP[row.status],
      recruiter: row.interviewer?.name ?? "Unassigned",
      invitationStatus: row.invitations[0]
        ? INVITATION_STATUS_MAP[row.invitations[0].status]
        : "Not Sent",
      deviceCheckStatus: "Not performed",
    }));
  } catch (error) {
    if (isMockFallbackAllowed()) {
      console.error("[data/interviews] falling back to mock data", error);
      return mockInterviews;
    }
    throw error;
  }
}
