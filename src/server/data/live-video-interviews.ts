import "server-only";
import { db } from "@/server/db";
import { requireOrgSession } from "@/server/permissions";
import { PERMISSIONS } from "@/server/permission-map";

export interface LiveInterviewSummary {
  id: string;
  candidateName: string;
  jobTitle: string;
  scheduledAt: Date | null;
  timezone: string | null;
  durationMinutes: number;
  recruiterName: string | null;
  status: string;
  roomName?: string;
}

export async function getUpcomingLiveInterviews(recruiterId?: string): Promise<LiveInterviewSummary[]> {
  const { organizationId } = await requireOrgSession(PERMISSIONS.INTERVIEW_VIEW);

  const interviews = await db.interview.findMany({
    where: {
      organizationId,
      type: "LIVE_VIDEO",
      status: { in: ["SCHEDULED", "IN_PROGRESS"] },
      ...(recruiterId && { interviewerId: recruiterId }),
    },
    include: {
      application: { include: { candidate: true, job: true } },
      interviewer: true,
      liveVideoRoom: true,
    },
    orderBy: { scheduledAt: "asc" },
  });

  return interviews.map((i) => ({
    id: i.id,
    candidateName: i.application.candidate.fullName,
    jobTitle: i.application.job.title,
    scheduledAt: i.scheduledAt,
    timezone: i.timezone,
    durationMinutes: i.durationMinutes,
    recruiterName: i.interviewer?.name || null,
    status: i.status,
    roomName: i.liveVideoRoom ? `room-${i.applicationId.slice(0, 8)}` : undefined,
  }));
}

export async function getInterviewForCandidate(
  interviewId: string,
  candidateId: string,
): Promise<LiveInterviewSummary | null> {
  const { organizationId } = await requireOrgSession(PERMISSIONS.INTERVIEW_VIEW);

  const interview = await db.interview.findFirst({
    where: {
      id: interviewId,
      organizationId,
      type: "LIVE_VIDEO",
      application: { candidateId },
    },
    include: {
      application: { include: { candidate: true, job: true } },
      interviewer: true,
      liveVideoRoom: true,
    },
  });

  if (!interview) return null;

  return {
    id: interview.id,
    candidateName: interview.application.candidate.fullName,
    jobTitle: interview.application.job.title,
    scheduledAt: interview.scheduledAt,
    timezone: interview.timezone,
    durationMinutes: interview.durationMinutes,
    recruiterName: interview.interviewer?.name || null,
    status: interview.status,
    roomName: interview.liveVideoRoom ? `room-${interview.applicationId.slice(0, 8)}` : undefined,
  };
}

export async function getInterviewAttendance(interviewId: string) {
  const interview = await db.interview.findUnique({
    where: { id: interviewId },
    include: { liveVideoRoom: { include: { attendance: true } } },
  });

  return interview?.liveVideoRoom?.attendance || null;
}
