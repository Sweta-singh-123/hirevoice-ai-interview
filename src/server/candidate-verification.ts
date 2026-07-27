import "server-only";

import bcrypt from "bcryptjs";
import { randomInt } from "crypto";

import { maskEmail } from "@/lib/interview-session";

import { appendAuditLog } from "./audit";
import {
  createInterviewSessionToken,
  verifyInterviewSessionToken,
} from "./candidate-session";
import { db, DatabaseNotConfiguredError } from "./db";
import { checkRateLimit } from "./rate-limit";
import { getEmailService } from "./email/email-service";
import { logEmailSend } from "./email/email-log";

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

const UID_INVALID_MESSAGE =
  "We couldn't verify that interview UID. Please check it and try again.";

const VERIFICATION_MISMATCH_MESSAGE =
  "We couldn't verify those details. Please check your UID and email.";

export type VerificationResult<T> =
  | {
      ok: true;
      data: T;
    }
  | {
      ok: false;
      error: string;
    };

/**
 * Resolves a candidate UID to an active interview.
 *
 * Debug messages are temporarily included to identify why a candidate UID
 * is being rejected during development.
 */
async function resolveActiveUidRecord(uid: string) {
  console.log("[OTP DEBUG] Looking up UID record", {
    uid,
    now: new Date().toISOString(),
  });

  const record = await db.interviewUID.findUnique({
    where: {
      uid,
    },
    include: {
      interview: {
        include: {
          application: {
            include: {
              candidate: true,
              job: true,
            },
          },
        },
      },
    },
  });

  if (!record) {
    console.log("[OTP DEBUG] Rejected: UID record not found", {
      uid,
    });

    return null;
  }

  console.log("[OTP DEBUG] UID record found", {
    uid: record.uid,
    now: new Date().toISOString(),
    expiresAt: record.expiresAt.toISOString(),
    revoked: record.revoked,
    usageStatus: record.usageStatus,
    interviewStatus: record.interview.status,
    deletedAt: record.interview.deletedAt,
    candidateEmail: record.interview.application.candidate.email,
  });

  if (record.revoked) {
    console.log("[OTP DEBUG] Rejected: UID revoked", {
      uid: record.uid,
    });

    return null;
  }

  // if (record.expiresAt < new Date()) {
  //   console.log("[OTP DEBUG] Rejected: UID expired", {
  //     uid: record.uid,
  //     now: new Date().toISOString(),
  //     expiresAt: record.expiresAt.toISOString(),
  //   });

  //   return null;
  // }
  const expiryEndOfDay = new Date(record.expiresAt);
expiryEndOfDay.setUTCHours(23, 59, 59, 999);

if (expiryEndOfDay < new Date()) {
  console.log("[OTP DEBUG] Rejected: UID expired", {
    uid: record.uid,
    now: new Date().toISOString(),
    expiresAt: record.expiresAt.toISOString(),
    expiryEndOfDay: expiryEndOfDay.toISOString(),
  });

  return null;
}

  if (record.usageStatus === "USED") {
    console.log("[OTP DEBUG] Rejected: UID already used", {
      uid: record.uid,
      usageStatus: record.usageStatus,
    });

    return null;
  }

  if (record.interview.deletedAt) {
    console.log("[OTP DEBUG] Rejected: interview deleted", {
      uid: record.uid,
      deletedAt: record.interview.deletedAt,
    });

    return null;
  }

  if (
    record.interview.status === "CANCELLED" ||
    record.interview.status === "EXPIRED"
  ) {
    console.log("[OTP DEBUG] Rejected: invalid interview status", {
      uid: record.uid,
      status: record.interview.status,
    });

    return null;
  }

  console.log("[OTP DEBUG] UID record accepted", {
    uid: record.uid,
    interviewId: record.interviewId,
  });

  return record;
}

/**
 * Step 1: resolve a candidate-facing UID to an interview.
 */
export async function lookupInterviewByUid(
  uid: string,
  rateLimitKey: string,
): Promise<
  VerificationResult<{
    interviewId: string;
    maskedEmail: string;
  }>
> {
  console.log("[OTP DEBUG] lookupInterviewByUid called", {
    uid,
    rateLimitKey,
    now: new Date().toISOString(),
  });

  const rate = await checkRateLimit(
    `uid-lookup:${rateLimitKey}`,
    UID_LOOKUP_LIMIT,
    UID_LOOKUP_WINDOW_MS,
  );

  console.log("[OTP DEBUG] UID lookup rate limit result", {
    uid,
    rateLimitKey,
    allowed: rate.allowed,
  });

  if (!rate.allowed) {
    console.log("[OTP DEBUG] Rejected: UID lookup rate limit exceeded", {
      uid,
      rateLimitKey,
    });

    return {
      ok: false,
      error: "Too many attempts. Please try again later.",
    };
  }

  try {
    const record = await resolveActiveUidRecord(uid);

    if (!record) {
      console.log("[OTP DEBUG] lookupInterviewByUid failed", {
        uid,
      });

      return {
        ok: false,
        error: UID_INVALID_MESSAGE,
      };
    }

    console.log("[OTP DEBUG] lookupInterviewByUid succeeded", {
      uid,
      interviewId: record.interviewId,
    });

    return {
      ok: true,
      data: {
        interviewId: record.interviewId,
        maskedEmail: maskEmail(
          record.interview.application.candidate.email,
        ),
      },
    };
  } catch (error) {
    console.error("[OTP DEBUG] lookupInterviewByUid unexpected error", error);

    if (error instanceof DatabaseNotConfiguredError) {
      return {
        ok: false,
        error: error.message,
      };
    }

    throw error;
  }
}

/**
 * Step 2: candidate confirms the UID and email.
 * On success, generate and send a development OTP.
 */
export async function requestOtp(
  uid: string,
  email: string,
  rateLimitKey: string,
): Promise<
  VerificationResult<{
    challengeId: string;
  }>
> {
  console.log("[OTP DEBUG] requestOtp called", {
    uid,
    email,
    normalizedEmail: email.trim().toLowerCase(),
    rateLimitKey,
    now: new Date().toISOString(),
  });

  const rate = await checkRateLimit(
    `otp-request:${rateLimitKey}`,
    OTP_REQUEST_LIMIT,
    OTP_REQUEST_WINDOW_MS,
  );

  console.log("[OTP DEBUG] OTP request rate limit result", {
    uid,
    rateLimitKey,
    allowed: rate.allowed,
  });

  if (!rate.allowed) {
    console.log("[OTP DEBUG] Rejected: OTP request rate limit exceeded", {
      uid,
      rateLimitKey,
    });

    return {
      ok: false,
      error: "Too many code requests. Please try again later.",
    };
  }

  try {
    const record = await resolveActiveUidRecord(uid);

    if (!record) {
      console.log("[OTP DEBUG] Rejected: active UID record unavailable", {
        uid,
      });

      return {
        ok: false,
        error: VERIFICATION_MISMATCH_MESSAGE,
      };
    }

    const candidate = record.interview.application.candidate;

    const storedEmail = candidate.email.trim().toLowerCase();
    const submittedEmail = email.trim().toLowerCase();
    const emailMatches = storedEmail === submittedEmail;

    console.log("[OTP DEBUG] Email comparison", {
      storedEmail,
      submittedEmail,
      emailMatches,
    });

    if (!emailMatches) {
      console.log("[OTP DEBUG] Rejected: email mismatch", {
        uid,
        storedEmail,
        submittedEmail,
      });

      return {
        ok: false,
        error: VERIFICATION_MISMATCH_MESSAGE,
      };
    }

    console.log("[OTP DEBUG] Candidate verification accepted", {
      uid,
      interviewId: record.interviewId,
      candidateEmail: candidate.email,
    });

    const code = randomInt(0, 1_000_000)
      .toString()
      .padStart(OTP_LENGTH, "0");

    const otpHash = await bcrypt.hash(code, 10);

    const expiresAt = new Date(
      Date.now() + OTP_EXPIRY_MINUTES * 60 * 1000,
    );

    const challenge = await db.otpChallenge.create({
      data: {
        interviewUidId: record.id,
        email: candidate.email,
        otpHash,
        maxAttempts: OTP_MAX_ATTEMPTS,
        expiresAt,
      },
    });

    console.log("[OTP DEBUG] OTP challenge created", {
      challengeId: challenge.id,
      interviewUidId: record.id,
      expiresAt: challenge.expiresAt.toISOString(),
    });

    // Send OTP email
    const emailService = getEmailService();
    const emailResult = await emailService.sendOtpEmail({
      candidateName: candidate.fullName,
      email: candidate.email,
      otpCode: code,
      expiryMinutes: OTP_EXPIRY_MINUTES,
      interviewContext: `${record.interview.type.replace(/_/g, " ")} interview for ${record.interview.application.job?.title || "position"}`,
    });

    await logEmailSend("otp-code", candidate.email, emailResult, {
      interviewId: record.interviewId,
      candidateId: candidate.id,
    });

    // Log in development only (not sensitive since hashed in DB)
    if (process.env.NODE_ENV !== "production") {
      console.log("[OTP DEBUG] OTP email sent", {
        email: candidate.email,
        challengeId: challenge.id,
        emailResult: emailResult.ok ? "success" : emailResult.error,
      });
    }

    await appendAuditLog({
      organizationId: record.interview.organizationId,
      actorLabel: "Candidate (unauthenticated)",
      action: "candidate.otp.request",
      entityType: "Interview",
      entityId: record.interviewId,
    });

    console.log("[OTP DEBUG] requestOtp succeeded", {
      uid,
      challengeId: challenge.id,
    });

    return {
      ok: true,
      data: {
        challengeId: challenge.id,
      },
    };
  } catch (error) {
    console.error("[OTP DEBUG] requestOtp unexpected error", error);

    if (error instanceof DatabaseNotConfiguredError) {
      return {
        ok: false,
        error: error.message,
      };
    }

    throw error;
  }
}

/**
 * Step 3: verify the submitted OTP.
 */
export async function verifyOtp(
  challengeId: string,
  code: string,
  rateLimitKey: string,
): Promise<
  VerificationResult<{
    interviewId: string;
    sessionToken: string;
    sessionMaxAgeSeconds: number;
  }>
> {
  console.log("[OTP DEBUG] verifyOtp called", {
    challengeId,
    rateLimitKey,
    codeLength: code.length,
    now: new Date().toISOString(),
  });

  const rate = await checkRateLimit(
    `otp-verify:${rateLimitKey}`,
    OTP_VERIFY_LIMIT,
    OTP_VERIFY_WINDOW_MS,
  );

  if (!rate.allowed) {
    console.log("[OTP DEBUG] Rejected: OTP verification rate limit exceeded", {
      challengeId,
      rateLimitKey,
    });

    return {
      ok: false,
      error: "Too many attempts. Please try again later.",
    };
  }

  try {
    const now = new Date();

    const claimedRows: number = await db.$executeRaw`
      UPDATE "OtpChallenge"
      SET attempts = attempts + 1
      WHERE id = ${challengeId}
        AND "consumedAt" IS NULL
        AND "expiresAt" > ${now}
        AND attempts < "maxAttempts"
    `;

    if (claimedRows === 0) {
      console.log("[OTP DEBUG] Rejected: OTP challenge unavailable", {
        challengeId,
      });

      return {
        ok: false,
        error:
          "This code is no longer valid. Please request a new one.",
      };
    }

    const challenge = await db.otpChallenge.findUnique({
      where: {
        id: challengeId,
      },
      include: {
        interviewUid: {
          include: {
            interview: true,
          },
        },
      },
    });

    if (!challenge) {
      console.log("[OTP DEBUG] Rejected: OTP challenge not found", {
        challengeId,
      });

      return {
        ok: false,
        error: "This verification session is no longer valid.",
      };
    }

    const matches = await bcrypt.compare(code, challenge.otpHash);

    if (!matches) {
      console.log("[OTP DEBUG] Rejected: incorrect OTP", {
        challengeId,
      });

      return {
        ok: false,
        error:
          "That code isn't valid. Please check your code and try again.",
      };
    }

    const consumed = await db.otpChallenge.updateMany({
      where: {
        id: challengeId,
        consumedAt: null,
      },
      data: {
        consumedAt: now,
      },
    });

    if (consumed.count === 0) {
      console.log("[OTP DEBUG] Rejected: OTP already consumed", {
        challengeId,
      });

      return {
        ok: false,
        error: "This code has already been used.",
      };
    }

    await db.interviewUID.update({
      where: {
        id: challenge.interviewUidId,
      },
      data: {
        usageStatus: "IN_USE",
      },
    });

    const { token, maxAgeSeconds } =
      createInterviewSessionToken(
        challenge.interviewUid.interviewId,
      );

    await appendAuditLog({
      organizationId:
        challenge.interviewUid.interview.organizationId,
      actorLabel: "Candidate (unauthenticated)",
      action: "candidate.otp.verify",
      entityType: "Interview",
      entityId: challenge.interviewUid.interviewId,
    });

    console.log("[OTP DEBUG] verifyOtp succeeded", {
      challengeId,
      interviewId: challenge.interviewUid.interviewId,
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
    console.error("[OTP DEBUG] verifyOtp unexpected error", error);

    if (error instanceof DatabaseNotConfiguredError) {
      return {
        ok: false,
        error: error.message,
      };
    }

    throw error;
  }
}

/**
 * Step 4: record candidate consent.
 */
export async function recordConsent(
  interviewId: string,
  consentType: "RECORDING" | "PRIVACY_NOTICE",
  sessionToken: string | undefined | null,
  ipAddress?: string,
): Promise<
  VerificationResult<{
    id: string;
  }>
> {
  try {
    if (
      !verifyInterviewSessionToken(
        sessionToken,
        interviewId,
      )
    ) {
      return {
        ok: false,
        error:
          "Your verification session has expired. Please verify again.",
      };
    }

    const interview = await db.interview.findUnique({
      where: {
        id: interviewId,
      },
    });

    if (!interview) {
      return {
        ok: false,
        error: "This interview could not be found.",
      };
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
      metadata: {
        consentType,
        policyVersion: CONSENT_POLICY_VERSION,
      },
    });

    return {
      ok: true,
      data: {
        id: record.id,
      },
    };
  } catch (error) {
    if (error instanceof DatabaseNotConfiguredError) {
      return {
        ok: false,
        error: error.message,
      };
    }

    throw error;
  }
}

/**
 * Step 5: record successful device-check completion.
 */
export async function recordDeviceCheckCompletion(
  interviewId: string,
  sessionToken: string | undefined | null,
): Promise<
  VerificationResult<{
    completedAt: Date;
  }>
> {
  try {
    if (
      !verifyInterviewSessionToken(
        sessionToken,
        interviewId,
      )
    ) {
      return {
        ok: false,
        error:
          "Your verification session has expired. Please verify again.",
      };
    }

    const interview = await db.interview.findUnique({
      where: {
        id: interviewId,
      },
    });

    if (!interview) {
      return {
        ok: false,
        error: "This interview could not be found.",
      };
    }

    if (
      interview.status === "CANCELLED" ||
      interview.status === "EXPIRED"
    ) {
      return {
        ok: false,
        error: "This interview is no longer available.",
      };
    }

    if (interview.status === "COMPLETED") {
      return {
        ok: false,
        error: "This interview has already been completed.",
      };
    }

    if (interview.deviceCheckCompletedAt) {
      return {
        ok: true,
        data: {
          completedAt: interview.deviceCheckCompletedAt,
        },
      };
    }

    const now = new Date();

    const updated = await db.interview.update({
      where: {
        id: interviewId,
      },
      data: {
        deviceCheckCompletedAt: now,
      },
    });

    await appendAuditLog({
      organizationId: interview.organizationId,
      actorLabel: "Candidate (unauthenticated)",
      action: "candidate.device_check.complete",
      entityType: "Interview",
      entityId: interviewId,
      metadata: {
        completedAt: now.toISOString(),
      },
    });

    return {
      ok: true,
      data: {
        completedAt: updated.deviceCheckCompletedAt!,
      },
    };
  } catch (error) {
    if (error instanceof DatabaseNotConfiguredError) {
      return {
        ok: false,
        error: error.message,
      };
    }

    throw error;
  }
}
