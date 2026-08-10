import "server-only";
import { db } from "@/server/db";
import {
  getInterviewSessionContext as getMockInterviewSessionContext,
  maskEmail,
  maskPhone,
  type InterviewSessionContext,
} from "@/lib/interview-session";

/**
 * Real, database-backed interview session context — for candidates whose
 * interview lives in Postgres (i.e. every actual candidate), rather than the
 * static mock dataset getInterviewSessionContext() reads from. Falls back to
 * the mock context if the interview can't be found (offline/dev, or a stale
 * link), so callers don't need two code paths.
 */
export async function getRealInterviewSessionContext(
  interviewId: string | undefined,
  uid?: string | null,
): Promise<InterviewSessionContext> {
  if (!interviewId) return getMockInterviewSessionContext(uid);

  const interview = await db.interview.findUnique({
    where: { id: interviewId },
    include: {
      application: { include: { candidate: true, job: true } },
      uid: true,
      interviewer: true,
    },
  });

  if (!interview) return getMockInterviewSessionContext(uid);

  const candidate = interview.application.candidate;

  return {
    uid: interview.uid?.uid ?? uid ?? "",
    candidateName: candidate.fullName,
    jobTitle: interview.application.job?.title ?? "Interview",
    maskedEmail: maskEmail(candidate.email),
    maskedPhone: candidate.phone ? maskPhone(candidate.phone) : "",
    durationMinutes: interview.durationMinutes ?? 30,
    language: interview.language ?? "English",
    recruiter: interview.interviewer?.name ?? "Recruiter",
  };
}
