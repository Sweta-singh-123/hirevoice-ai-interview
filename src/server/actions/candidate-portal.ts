"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import {
  requireCandidateSession,
  requireCandidateInterviewAccess,
} from "@/server/candidate-guard-auth";
import { createInterviewSessionToken, CANDIDATE_SESSION_COOKIE } from "@/server/candidate-session";

/**
 * Bridges a portal-authenticated candidate (email+password session) into a
 * real interview session. Mints the same signed, single-interview session
 * token System A's UID+OTP verification issues, so every downstream guard
 * (system-check, lobby, session, complete) works unmodified regardless of
 * which path the candidate authenticated through.
 */
export async function startPortalInterview(interviewId: string): Promise<{ ok: false; error: string }> {
  const { candidateId, organizationId } = await requireCandidateSession();

  const access = await requireCandidateInterviewAccess(interviewId, candidateId, organizationId);
  if (!access.ok) {
    return { ok: false, error: access.error };
  }

  const { interview } = access;
  const canStart =
    interview.status === "IN_PROGRESS" ||
    (interview.status === "SCHEDULED" &&
      interview.scheduledAt !== null &&
      interview.scheduledAt <= new Date() &&
      interview.uid?.usageStatus === "UNUSED");

  if (!canStart) {
    return { ok: false, error: "This interview isn't available to start yet." };
  }

  const { token, maxAgeSeconds } = createInterviewSessionToken(interviewId);
  const cookieStore = await cookies();
  cookieStore.set(CANDIDATE_SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    maxAge: maxAgeSeconds,
    path: "/",
  });

  const uidParam = interview.uid?.uid ? `?uid=${encodeURIComponent(interview.uid.uid)}` : "";
  redirect(`/interview/system-check${uidParam}`);
}
