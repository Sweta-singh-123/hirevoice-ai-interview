import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { CANDIDATE_SESSION_COOKIE, getVerifiedInterviewId } from "./candidate-session";
import { db } from "./db";
import { isDatabaseConfigured } from "./env";

export const CANDIDATE_ACCESS_PATH = "/interview/access";
export const CANDIDATE_SESSION_ERROR_PARAM = "error";
export const CANDIDATE_SESSION_ERROR_VALUE = "session";

export type CandidateSessionVerdict = { ok: true; interviewId: string } | { ok: false };

type GuardOptions = {
  /**
   * The interview-completion page is the one route where a COMPLETED
   * interview is the expected, legitimate state — everywhere else
   * (lobby/system-check/session) a completed interview must not be
   * re-enterable.
   */
  allowCompleted?: boolean;
  /**
   * Lobby and session pages require the candidate to have completed device
   * checks before entering. System-check page sets this to false (default).
   */
  requireDeviceCheck?: boolean;
};

/**
 * Pure verification of a candidate session token against the current
 * database state of the interview it claims to be for. Deliberately has no
 * dependency on cookies()/redirect() (Next.js request-scoped APIs) so it can
 * be unit tested directly — see tests/candidate-route-guard.test.ts.
 *
 * The interviewId is never taken from a caller-supplied value (URL/UID/query
 * param) — it comes only from the signed token itself, so a session for one
 * interview can never be used to view another, and a forged/expired token
 * can never resolve to any interview at all.
 */
export async function evaluateCandidateSession(
  token: string | undefined | null,
  options: GuardOptions = {},
): Promise<CandidateSessionVerdict> {
  const interviewId = getVerifiedInterviewId(token);
  if (!interviewId) return { ok: false };

  const interview = await db.interview.findUnique({
    where: { id: interviewId },
    include: { uid: true },
  });
  if (!interview) return { ok: false };
  if (interview.uid?.revoked) return { ok: false };
  if (interview.status === "CANCELLED" || interview.status === "EXPIRED") return { ok: false };
  if (interview.status === "COMPLETED" && !options.allowCompleted) return { ok: false };
  if (options.requireDeviceCheck && !interview.deviceCheckCompletedAt) return { ok: false };

  return { ok: true, interviewId: interview.id };
}

/**
 * Server-side guard for candidate-facing pages (lobby, system check,
 * session, completion). Redirects to the candidate access page with a
 * single generic error indicator on any failure — never a message that
 * distinguishes "expired" from "revoked" from "wrong interview" from
 * "no such interview", which would let someone probe for valid UIDs/ids.
 *
 * In mock-only mode (no DATABASE_URL configured), there is no real
 * candidate session to check yet — this is a no-op so the existing
 * mock-driven candidate journey keeps working exactly as it does today.
 */
export async function guardCandidateRoute(options: GuardOptions = {}): Promise<string | null> {
  if (!isDatabaseConfigured()) return null;

  const cookieStore = await cookies();
  const token = cookieStore.get(CANDIDATE_SESSION_COOKIE)?.value;
  const verdict = await evaluateCandidateSession(token, options);

  if (!verdict.ok) {
    redirect(`${CANDIDATE_ACCESS_PATH}?${CANDIDATE_SESSION_ERROR_PARAM}=${CANDIDATE_SESSION_ERROR_VALUE}`);
  }

  return verdict.interviewId;
}
