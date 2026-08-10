/**
 * Candidate authentication guards for portal access.
 * Validates candidate session and organization scoping.
 */

import "server-only";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { db } from "./db";
import { verifyCandidateSessionToken } from "./candidate-auth";

export const CANDIDATE_SESSION_COOKIE = "candidate_session";
export const CANDIDATE_LOGIN_PATH = "/candidate/login";

export type CandidateSessionVerdict =
  | { ok: true; candidateId: string; organizationId: string }
  | { ok: false };

/**
 * Pure verification of a candidate session token.
 * Returns candidateId and organizationId if valid.
 */
export async function evaluateCandidateSession(
  token: string | undefined | null,
): Promise<CandidateSessionVerdict> {
  const candidateId = await verifyCandidateSessionToken(token);
  if (!candidateId) return { ok: false };

  try {
    const candidate = await db.candidate.findUnique({
      where: { id: candidateId },
      select: { id: true, organizationId: true, deletedAt: true },
    });

    if (!candidate || candidate.deletedAt) return { ok: false };

    return {
      ok: true,
      candidateId: candidate.id,
      organizationId: candidate.organizationId,
    };
  } catch (error) {
    console.error("[Candidate Guard] Session evaluation error:", error);
    return { ok: false };
  }
}

/**
 * Server-side guard for candidate-authenticated pages.
 * Returns candidateId and organizationId if valid, otherwise redirects to login.
 */
export async function requireCandidateSession(): Promise<{
  candidateId: string;
  organizationId: string;
}> {
  const cookieStore = await cookies();
  const token = cookieStore.get(CANDIDATE_SESSION_COOKIE)?.value;
  const verdict = await evaluateCandidateSession(token);

  if (!verdict.ok) {
    redirect(CANDIDATE_LOGIN_PATH);
  }

  return verdict;
}

/**
 * Get candidate session without redirecting (for optional auth).
 */
export async function getCandidateSession(): Promise<{
  candidateId: string;
  organizationId: string;
} | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(CANDIDATE_SESSION_COOKIE)?.value;
  const verdict = await evaluateCandidateSession(token);

  if (!verdict.ok) return null;

  return verdict;
}

/**
 * Verify candidate can access an interview.
 * Checks ownership and organization scoping.
 */
type InterviewData = {
  id: string;
  status: string;
  type: string;
  organizationId: string;
  deletedAt: Date | null;
  scheduledAt: Date | null;
  durationMinutes: number | null;
  timezone: string | null;
  uid: { uid: string; usageStatus: string } | null;
  interviewer: { name: string; email: string } | null;
  application: {
    candidate: { id: string; organizationId: string };
    job: { title?: string; description?: string | null };
  };
  agent?: unknown;
  template?: unknown;
};

export async function requireCandidateInterviewAccess(
  interviewId: string,
  authenticatedCandidateId: string,
  authenticatedOrgId: string,
): Promise<{
  ok: true;
  interview: InterviewData;
} | {
  ok: false;
  error: string;
}> {
  try {
    const interview = await db.interview.findUnique({
      where: { id: interviewId },
      include: {
        application: {
          include: {
            candidate: true,
            job: true,
          },
        },
        agent: true,
        template: true,
        uid: true,
        interviewer: true,
      },
    });

    if (!interview) {
      return { ok: false, error: "Interview not found" };
    }

    // Verify organization scoping
    if (interview.organizationId !== authenticatedOrgId) {
      return { ok: false, error: "Interview not found" };
    }

    // Verify candidate ownership
    if (interview.application.candidate.id !== authenticatedCandidateId) {
      return { ok: false, error: "Interview not found" };
    }

    // Verify interview is not deleted
    if (interview.deletedAt) {
      return { ok: false, error: "Interview not found" };
    }

    return { ok: true, interview };
  } catch (error) {
    console.error("[Candidate Guard] Interview access check error:", error);
    return { ok: false, error: "Failed to verify interview access" };
  }
}
