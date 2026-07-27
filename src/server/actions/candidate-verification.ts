"use server";

import { cookies } from "next/headers";
import {
  lookupInterviewByUid,
  recordConsent,
  recordDeviceCheckCompletion,
  requestOtp,
  verifyOtp,
  type VerificationResult,
} from "@/server/candidate-verification";
import { CANDIDATE_SESSION_COOKIE } from "@/server/candidate-session";
import { db } from "@/server/db";

export async function checkInterviewUid(
  uid: string,
): Promise<VerificationResult<{ interviewId: string; maskedEmail: string }>> {
  return lookupInterviewByUid(uid, uid);
}

export async function requestCandidateOtp(
  uid: string,
  email: string,
): Promise<VerificationResult<{ challengeId: string }>> {
  return requestOtp(uid, email, uid);
}

/**
 * Re-sends a code for an existing challenge without asking the browser to
 * resubmit the candidate's email — looks the email up server-side from the
 * original challenge record instead. The previous challenge must belong to
 * this exact UID, so a stray/foreign challengeId can't be used to trigger a
 * resend against a different interview.
 */
export async function resendCandidateOtp(
  uid: string,
  previousChallengeId: string,
): Promise<VerificationResult<{ challengeId: string }>> {
  const previous = await db.otpChallenge.findUnique({
    where: { id: previousChallengeId },
    include: { interviewUid: true },
  });
  if (!previous || previous.interviewUid.uid !== uid) {
    return { ok: false, error: "This verification session is no longer valid." };
  }
  return requestOtp(uid, previous.email, uid);
}

export async function verifyCandidateOtp(
  uid: string,
  challengeId: string,
  code: string,
): Promise<VerificationResult<{ interviewId: string }>> {
  const result = await verifyOtp(challengeId, code, uid);
  if (!result.ok) return result;

  // Issue the short-lived candidate interview session as an httpOnly
  // cookie — subsequent candidate-facing writes (consent) require this
  // instead of trusting a resubmitted UID/interviewId alone.
  const cookieStore = await cookies();
  cookieStore.set(CANDIDATE_SESSION_COOKIE, result.data.sessionToken, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    maxAge: result.data.sessionMaxAgeSeconds,
    path: "/",
  });

  return { ok: true, data: { interviewId: result.data.interviewId } };
}

export async function submitCandidateConsent(
  interviewId: string,
  consentType: "RECORDING" | "PRIVACY_NOTICE",
): Promise<VerificationResult<{ id: string }>> {
  const cookieStore = await cookies();
  const sessionToken = cookieStore.get(CANDIDATE_SESSION_COOKIE)?.value;
  return recordConsent(interviewId, consentType, sessionToken);
}

export async function completeDeviceCheck(
  interviewId: string,
): Promise<VerificationResult<{ completedAt: Date }>> {
  const cookieStore = await cookies();
  const sessionToken = cookieStore.get(CANDIDATE_SESSION_COOKIE)?.value;
  return recordDeviceCheckCompletion(interviewId, sessionToken);
}
