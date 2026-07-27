import "server-only";
import bcrypt from "bcryptjs";
import { randomInt } from "crypto";
import { maskEmail } from "@/lib/interview-session";
import { appendAuditLog } from "./audit";
import { createInterviewSessionToken, verifyInterviewSessionToken } from "./candidate-session";
import { db, DatabaseNotConfiguredError } from "./db";
import { checkRateLimit } from "./rate-limit";
import { devOtpAdapter } from "./otp-adapter.dev";

const OTP_LENGTH = 6;
const OTP_EXPIRY_MINUTES = 10;
const OTP_MAX_ATTEMPTS = 5;
const UID_LOOKUP_LIMIT = 10;
const UID_LOOKUP_WINDOW_MS = 15 * 60 * 1000;
const OTP_REQUEST_LIMIT = 3;
const OTP_REQUEST_WINDOW_MS = 15 * 60 * 1000;
const OTP_VERIFY_LIMIT = 5;
const OTP_VERIFY_WINDOW_MS = 15 * 60 * 1000;
const CONSENT_POLICY_VERSION = "1.0";

// A single generic message for every way a UID can fail to resolve to a
// usable interview (doesn't exist, revoked, expired, already used, or the
// interview itself is cancelled/expired) — distinguishing these to the
// caller would let someone probe for which UIDs are "real".
const UID_INVALID_MESSAGE = "We couldn't verify that interview UID. Please check it and try again.";
const VERIFICATION_MISMATCH_MESSAGE =
  "We couldn't verify those details. Please check your UID and email.";

export type VerificationResult<T> = { ok: true; data: T } | { ok: false; error: string };

/**
 * Resolves a UID to its interview only if the UID and the interview it
 * points at are both still in a state that should grant any access at all.
 * Returns null for every failure case so callers can't distinguish "no such
 * UID" from "revoked" from "already completed" from "cancelled".
 */
async function resolveActiveUidRecord(uid: string) {
  const record = await db.interviewUID.findUnique({
    where: { uid },
    include: { interview: { include: { application: { include: { candidate: true } } } } },
  });

  if (!record) return null;
  if (record.revoked) return null;
  if (record.expiresAt < new Date()) return null;
  if (record.usageStatus === "USED") return null;
  if (record.interview.deletedAt) return null;
  if (record.interview.status === "CANCELLED" || record.interview.status === "EXPIRED") return null;

  return record;
}

/**
 * Step 1: resolve a candidate-facing UID to an interview, without revealing
 * whether a mismatched email belongs to a real interview (see requestOtp).
 * Rate-limited by the UID itself — bounds automated guessing against any one
 * UID (a full enumeration defense would also need an IP-derived key, which
 * this app does not currently capture; see phase report).
 */
export async function lookupInterviewByUid(
  uid: string,
  rateLimitKey: string,
): Promise<VerificationResult<{ interviewId: string; maskedEmail: string }>> {
  const rate = await checkRateLimit(`uid-lookup:${rateLimitKey}`, UID_LOOKUP_LIMIT, UID_LOOKUP_WINDOW_MS);
  if (!rate.allowed) {
    return { ok: false, error: "Too many attempts. Please try again later." };
  }

  try {
    const record = await resolveActiveUidRecord(uid);
    if (!record) {
      return { ok: false, error: UID_INVALID_MESSAGE };
    }

    return {
      ok: true,
      data: {
        interviewId: record.interviewId,
        maskedEmail: maskEmail(record.interview.application.candidate.email),
      },
    };
  } catch (error) {
    if (error instanceof DatabaseNotConfiguredError) return { ok: false, error: error.message };
    throw error;
  }
}

/**
 * Step 2: candidate confirms UID + email together (UID alone is never
 * sufficient access). On success, sends a one-time code via the dev-only
 * adapter and stores only its bcrypt hash.
 */
export async function requestOtp(
  uid: string,
  email: string,
  rateLimitKey: string,
): Promise<VerificationResult<{ challengeId: string }>> {
  const rate = await checkRateLimit(`otp-request:${rateLimitKey}`, OTP_REQUEST_LIMIT, OTP_REQUEST_WINDOW_MS);
  if (!rate.allowed) {
    return { ok: false, error: "Too many code requests. Please try again later." };
  }

  try {
    const record = await resolveActiveUidRecord(uid);
    if (!record) {
      // Deliberately the same message as an email mismatch below — never
      // reveal whether the UID itself was the problem.
      return { ok: false, error: VERIFICATION_MISMATCH_MESSAGE };
    }

    const candidate = record.interview.application.candidate;
    const emailMatches = candidate.email.trim().toLowerCase() === email.trim().toLowerCase();
    if (!emailMatches) {
      return { ok: false, error: VERIFICATION_MISMATCH_MESSAGE };
    }

    const code = randomInt(0, 1_000_000).toString().padStart(OTP_LENGTH, "0");
    const otpHash = await bcrypt.hash(code, 10);
    const expiresAt = new Date(Date.now() + OTP_EXPIRY_MINUTES * 60 * 1000);

    const challenge = await db.otpChallenge.create({
      data: {
        interviewUidId: record.id,
        email: candidate.email,
        otpHash,
        maxAttempts: OTP_MAX_ATTEMPTS,
        expiresAt,
      },
    });

    // Dev-only: logs the code to the server console instead of sending a
    // real email/SMS. Never logs the hash or persists the plaintext code.
    await devOtpAdapter.sendOtp(candidate.email, code);

    await appendAuditLog({
      organizationId: record.interview.organizationId,
      actorLabel: "Candidate (unauthenticated)",
      action: "candidate.otp.request",
      entityType: "Interview",
      entityId: record.interviewId,
    });

    return { ok: true, data: { challengeId: challenge.id } };
  } catch (error) {
    if (error instanceof DatabaseNotConfiguredError) return { ok: false, error: error.message };
    throw error;
  }
}

/**
 * Step 3: verify the submitted code against the stored hash. Expiry,
 * consumption, and the attempt limit are all enforced by a single
 * conditional update (not a read-then-write), so concurrent verify
 * requests can't race past the max-attempts limit.
 */
export async function verifyOtp(
  challengeId: string,
  code: string,
  rateLimitKey: string,
): Promise<VerificationResult<{ interviewId: string; sessionToken: string; sessionMaxAgeSeconds: number }>> {
  const rate = await checkRateLimit(`otp-verify:${rateLimitKey}`, OTP_VERIFY_LIMIT, OTP_VERIFY_WINDOW_MS);
  if (!rate.allowed) {
    return { ok: false, error: "Too many attempts. Please try again later." };
  }

  try {
    const now = new Date();

    // Atomically claims one attempt: only succeeds if the challenge is
    // still unconsumed, unexpired, and under ITS OWN attempt limit. This is
    // the single source of truth for "is this attempt allowed" — there is no
    // separate read-then-check-then-write, so two concurrent requests can't
    // both observe attempts < maxAttempts and both proceed. Comparing two
    // columns (attempts < maxAttempts) isn't expressible in a Prisma `where`
    // filter, so this one claim step uses a raw statement; everything else
    // stays on the regular Prisma client.
    const claimedRows: number = await db.$executeRaw`
      UPDATE "OtpChallenge"
      SET attempts = attempts + 1
      WHERE id = ${challengeId}
        AND "consumedAt" IS NULL
        AND "expiresAt" > ${now}
        AND attempts < "maxAttempts"
    `;
    if (claimedRows === 0) {
      return { ok: false, error: "This code is no longer valid. Please request a new one." };
    }

    const challenge = await db.otpChallenge.findUnique({
      where: { id: challengeId },
      include: { interviewUid: { include: { interview: true } } },
    });
    if (!challenge) {
      return { ok: false, error: "This verification session is no longer valid." };
    }

    const matches = await bcrypt.compare(code, challenge.otpHash);
    if (!matches) {
      return { ok: false, error: "That code isn't valid. Please check your code and try again." };
    }

    // Atomically mark consumed so a duplicate concurrent verify of the
    // correct code can't both succeed.
    const consumed = await db.otpChallenge.updateMany({
      where: { id: challengeId, consumedAt: null },
      data: { consumedAt: now },
    });
    if (consumed.count === 0) {
      return { ok: false, error: "This code has already been used." };
    }

    await db.interviewUID.update({
      where: { id: challenge.interviewUidId },
      data: { usageStatus: "IN_USE" },
    });

    const { token, maxAgeSeconds } = createInterviewSessionToken(challenge.interviewUid.interviewId);

    await appendAuditLog({
      organizationId: challenge.interviewUid.interview.organizationId,
      actorLabel: "Candidate (unauthenticated)",
      action: "candidate.otp.verify",
      entityType: "Interview",
      entityId: challenge.interviewUid.interviewId,
    });

    return {
      ok: true,
      data: {
        interviewId: challenge.interviewUid.interviewId,
        sessionToken: token,
        sessionMaxAgeSeconds: maxAgeSeconds,
      },
    };
  } catch (error) {
    if (error instanceof DatabaseNotConfiguredError) return { ok: false, error: error.message };
    throw error;
  }
}

/**
 * Step 4: record the lobby's recording/privacy consent confirmations.
 * Requires a valid candidate interview session (issued by verifyOtp) scoped
 * to this exact interview — callers must not be able to record consent for
 * an interview by guessing its id alone.
 */
export async function recordConsent(
  interviewId: string,
  consentType: "RECORDING" | "PRIVACY_NOTICE",
  sessionToken: string | undefined | null,
  ipAddress?: string,
): Promise<VerificationResult<{ id: string }>> {
  try {
    if (!verifyInterviewSessionToken(sessionToken, interviewId)) {
      return { ok: false, error: "Your verification session has expired. Please verify again." };
    }

    const interview = await db.interview.findUnique({ where: { id: interviewId } });
    if (!interview) {
      return { ok: false, error: "This interview could not be found." };
    }

    const record = await db.consentRecord.create({
      data: {
        interviewId,
        consentType,
        consentedAt: new Date(),
        policyVersion: CONSENT_POLICY_VERSION,
        ipAddress,
      },
    });

    await appendAuditLog({
      organizationId: interview.organizationId,
      actorLabel: "Candidate (unauthenticated)",
      action: "candidate.consent.record",
      entityType: "Interview",
      entityId: interviewId,
      metadata: { consentType, policyVersion: CONSENT_POLICY_VERSION },
    });

    return { ok: true, data: { id: record.id } };
  } catch (error) {
    if (error instanceof DatabaseNotConfiguredError) return { ok: false, error: error.message };
    throw error;
  }
}

/**
 * Step 5: record successful device check completion. Requires a valid
 * candidate interview session (issued by verifyOtp) scoped to this exact
 * interview. Idempotent: calling again preserves the original completion
 * timestamp unless explicitly documented otherwise.
 */
export async function recordDeviceCheckCompletion(
  interviewId: string,
  sessionToken: string | undefined | null,
): Promise<VerificationResult<{ completedAt: Date }>> {
  try {
    if (!verifyInterviewSessionToken(sessionToken, interviewId)) {
      return { ok: false, error: "Your verification session has expired. Please verify again." };
    }

    const interview = await db.interview.findUnique({ where: { id: interviewId } });
    if (!interview) {
      return { ok: false, error: "This interview could not be found." };
    }

    // Reject interviews that are cancelled, expired, or already completed
    if (interview.status === "CANCELLED" || interview.status === "EXPIRED") {
      return { ok: false, error: "This interview is no longer available." };
    }
    if (interview.status === "COMPLETED") {
      return { ok: false, error: "This interview has already been completed." };
    }

    // Idempotent: if already completed, return the existing timestamp
    if (interview.deviceCheckCompletedAt) {
      return { ok: true, data: { completedAt: interview.deviceCheckCompletedAt } };
    }

    // Record completion timestamp
    const now = new Date();
    const updated = await db.interview.update({
      where: { id: interviewId },
      data: { deviceCheckCompletedAt: now },
    });

    await appendAuditLog({
      organizationId: interview.organizationId,
      actorLabel: "Candidate (unauthenticated)",
      action: "candidate.device_check.complete",
      entityType: "Interview",
      entityId: interviewId,
      metadata: { completedAt: now.toISOString() },
    });

    return { ok: true, data: { completedAt: updated.deviceCheckCompletedAt! } };
  } catch (error) {
    if (error instanceof DatabaseNotConfiguredError) return { ok: false, error: error.message };
    throw error;
  }
}
