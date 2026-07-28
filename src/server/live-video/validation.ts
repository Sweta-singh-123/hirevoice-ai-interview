import "server-only";
import { db } from "@/server/db";

export function generateLiveVideoRoomName(applicationId: string): string {
  const timestamp = Date.now();
  const randomSuffix = Math.random().toString(36).substring(2, 8);
  return `room-${applicationId.slice(0, 8)}-${timestamp}-${randomSuffix}`;
}

export async function validateRecruiterAccess(
  assignedInterviewerId: string | null,
  currentUserId: string,
  organizationId: string,
): Promise<boolean> {
  // If an interviewer was assigned, only that interviewer can join
  if (assignedInterviewerId && assignedInterviewerId !== currentUserId) {
    return false;
  }

  // Verify the current user belongs to the same organization
  const user = await db.user.findFirst({
    where: { id: currentUserId, organizationId, isActive: true },
  });

  return !!user;
}

export async function validateCandidateAccess(
  candidateId: string,
  currentCandidateId: string | null | undefined,
): Promise<boolean> {
  // Candidate can only access their own interview
  return candidateId === currentCandidateId;
}

export async function validateInterviewScheduleTime(scheduledAt: Date): Promise<boolean> {
  // Interview must be scheduled at least 30 minutes in the future
  const now = new Date();
  const minScheduleTime = new Date(now.getTime() + 30 * 60 * 1000);
  return scheduledAt >= minScheduleTime;
}
