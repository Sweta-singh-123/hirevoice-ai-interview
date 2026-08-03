/**
 * Candidate authentication system.
 * Handles passwordless login via email + OTP.
 */

import "server-only";

import bcrypt from "bcryptjs";
import { randomInt, randomBytes } from "crypto";
import { db } from "./db";
import { checkRateLimit } from "./rate-limit";
import { getEmailService } from "./email/email-service";
import { logEmailSend } from "./email/email-log";

const LOGIN_OTP_LENGTH = 6;
const LOGIN_OTP_EXPIRY_MINUTES = 10;
const LOGIN_MAX_ATTEMPTS = 5;

const LOGIN_REQUEST_LIMIT = 3;
const LOGIN_REQUEST_WINDOW_MS = 15 * 60 * 1000; // 15 minutes

const LOGIN_VERIFY_LIMIT = 10;
const LOGIN_VERIFY_WINDOW_MS = 15 * 60 * 1000; // 15 minutes

/**
 * Normalize and hash an email for rate limiting and lookups.
 */
export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function hashEmail(email: string): string {
  const normalized = normalizeEmail(email);
  return Buffer.from(normalized).toString("base64");
}

/**
 * Request a login OTP for a candidate.
 * Returns a login challenge ID to be used in verification.
 */
export async function requestCandidateLoginOtp(
  email: string,
  organizationId: string,
): Promise<{
  ok: true;
  challengeId: string;
} | {
  ok: false;
  error: string;
}> {
  const normalizedEmail = normalizeEmail(email);
  const emailHash = hashEmail(normalizedEmail);

  // Rate limit login requests per email
  const rateLimitKey = `candidate-login-request:${emailHash}`;
  const rateLimit = await checkRateLimit(
    rateLimitKey,
    LOGIN_REQUEST_LIMIT,
    LOGIN_REQUEST_WINDOW_MS,
  );

  if (!rateLimit.allowed) {
    return {
      ok: false,
      error: "Too many login requests. Please try again later.",
    };
  }

  try {
    // Find or create candidate by email in this organization
    const candidate = await db.candidate.findFirst({
      where: {
        email: normalizedEmail,
        organizationId,
      },
    });

    if (!candidate) {
      // Don't reveal whether email exists — return generic success
      // Log this for security monitoring
      console.warn("[Candidate Auth] Login attempt for unknown email", {
        email: normalizedEmail,
        organizationId,
      });

      // Still return success to avoid email enumeration
      return {
        ok: true,
        challengeId: "unknown-candidate", // Placeholder
      };
    }

    // Generate OTP code
    const code = randomInt(0, 1_000_000)
      .toString()
      .padStart(LOGIN_OTP_LENGTH, "0");

    const codeHash = await bcrypt.hash(code, 10);
    const expiresAt = new Date(
      Date.now() + LOGIN_OTP_EXPIRY_MINUTES * 60 * 1000,
    );

    // Create login challenge
    const challenge = await db.candidateLoginChallenge.create({
      data: {
        candidateId: candidate.id,
        codeHash,
        expiresAt,
      },
    });

    // Send OTP email
    const emailService = getEmailService();
    const emailResult = await emailService.sendOtpEmail({
      candidateName: candidate.fullName,
      email: candidate.email,
      otpCode: code,
      expiryMinutes: LOGIN_OTP_EXPIRY_MINUTES,
      interviewContext: "candidate portal access",
    });

    await logEmailSend("candidate-login-otp", candidate.email, emailResult, {
      candidateId: candidate.id,
    });

    // Log OTP only in development
    if (process.env.NODE_ENV !== "production") {
      console.log("[Candidate Auth] Login OTP sent", {
        email: normalizedEmail,
        challengeId: challenge.id,
        code,
      });
    }

    return {
      ok: true,
      challengeId: challenge.id,
    };
  } catch (error) {
    console.error("[Candidate Auth] Login OTP request error:", error);
    return {
      ok: false,
      error: "Failed to process login request. Please try again.",
    };
  }
}

/**
 * Verify a login OTP and create a candidate session.
 */
export async function verifyCandidateLoginOtp(
  challengeId: string,
  code: string,
  organizationId: string,
): Promise<{
  ok: true;
  sessionToken: string;
  candidateId: string;
  maxAgeSeconds: number;
} | {
  ok: false;
  error: string;
}> {
  // Rate limit verification attempts
  const rateLimitKey = `candidate-login-verify:${challengeId}`;
  const rateLimit = await checkRateLimit(
    rateLimitKey,
    LOGIN_VERIFY_LIMIT,
    LOGIN_VERIFY_WINDOW_MS,
  );

  if (!rateLimit.allowed) {
    return {
      ok: false,
      error: "Too many verification attempts. Please request a new code.",
    };
  }

  try {
    // Find challenge
    const challenge = await db.candidateLoginChallenge.findUnique({
      where: { id: challengeId },
      include: { candidate: true },
    });

    if (!challenge) {
      return {
        ok: false,
        error: "Invalid verification code.",
      };
    }

    // Verify challenge belongs to organization
    if (challenge.candidate.organizationId !== organizationId) {
      return {
        ok: false,
        error: "Invalid verification code.",
      };
    }

    // Check expiry
    if (challenge.expiresAt < new Date()) {
      return {
        ok: false,
        error: "Verification code expired. Please request a new code.",
      };
    }

    // Check already used
    if (challenge.usedAt) {
      return {
        ok: false,
        error: "Verification code already used.",
      };
    }

    // Check attempts
    if (challenge.attempts >= LOGIN_MAX_ATTEMPTS) {
      return {
        ok: false,
        error: "Too many verification attempts. Please request a new code.",
      };
    }

    // Verify code
    const codeMatches = await bcrypt.compare(code, challenge.codeHash);

    if (!codeMatches) {
      // Increment attempts
      await db.candidateLoginChallenge.update({
        where: { id: challengeId },
        data: { attempts: challenge.attempts + 1 },
      });

      return {
        ok: false,
        error: "Incorrect verification code.",
      };
    }

    // Mark challenge as used
    await db.candidateLoginChallenge.update({
      where: { id: challengeId },
      data: { usedAt: new Date() },
    });

    // Create session token
    const sessionToken = await createCandidateSession(challenge.candidate.id);

    return {
      ok: true,
      sessionToken,
      candidateId: challenge.candidate.id,
      maxAgeSeconds: 30 * 24 * 60 * 60, // 30 days
    };
  } catch (error) {
    console.error("[Candidate Auth] OTP verification error:", error);
    return {
      ok: false,
      error: "Failed to verify code. Please try again.",
    };
  }
}

/**
 * Verify a candidate's email + password and create a portal session.
 * Replaces the emailed-OTP step entirely — the candidate's password (set by
 * staff when the candidate was added, see addCandidate()) is the proof of
 * identity, so no email round-trip is needed to log in.
 */
export async function verifyCandidatePasswordLogin(
  email: string,
  password: string,
  organizationId: string,
): Promise<{
  ok: true;
  sessionToken: string;
  candidateId: string;
  maxAgeSeconds: number;
} | {
  ok: false;
  error: string;
}> {
  const normalizedEmail = normalizeEmail(email);
  const rateLimitKey = `candidate-password-login:${organizationId}:${hashEmail(normalizedEmail)}`;
  const rateLimit = await checkRateLimit(rateLimitKey, LOGIN_VERIFY_LIMIT, LOGIN_VERIFY_WINDOW_MS);

  if (!rateLimit.allowed) {
    return { ok: false, error: "Too many login attempts. Please try again later." };
  }

  try {
    const candidate = await db.candidate.findUnique({
      where: { organizationId_email: { organizationId, email: normalizedEmail } },
    });

    // Same generic error whether the candidate doesn't exist, has no
    // password set yet, or typed the wrong one — never reveal which.
    if (!candidate || !candidate.passwordHash) {
      return { ok: false, error: "Invalid email or password." };
    }

    const passwordMatches = await bcrypt.compare(password, candidate.passwordHash);
    if (!passwordMatches) {
      return { ok: false, error: "Invalid email or password." };
    }

    const sessionToken = await createCandidateSession(candidate.id);

    return {
      ok: true,
      sessionToken,
      candidateId: candidate.id,
      maxAgeSeconds: 30 * 24 * 60 * 60,
    };
  } catch (error) {
    console.error("[Candidate Auth] Password login error:", error);
    return { ok: false, error: "Failed to log in. Please try again." };
  }
}

/**
 * Create a candidate session token (long-lived for portal).
 */
async function createCandidateSession(candidateId: string): Promise<string> {
  const expiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000); // 30 days
  const randomToken = randomBytes(32).toString("hex");
  const tokenHash = await bcrypt.hash(randomToken, 10);

  await db.candidateSession.create({
    data: {
      candidateId,
      tokenHash,
      expiresAt,
    },
  });

  return randomToken;
}

/**
 * Verify a candidate session token.
 */
export async function verifyCandidateSessionToken(
  token: string | undefined | null,
): Promise<string | null> {
  if (!token) return null;

  try {
    // Find session by token (brute force protection via rate limiting)
    const sessions = await db.candidateSession.findMany({
      where: {
        expiresAt: { gt: new Date() },
        revokedAt: null,
      },
    });

    for (const session of sessions) {
      const matches = await bcrypt.compare(token, session.tokenHash);
      if (matches) {
        // Update last used
        await db.candidateSession.update({
          where: { id: session.id },
          data: { lastUsedAt: new Date() },
        });
        return session.candidateId;
      }
    }

    return null;
  } catch (error) {
    console.error("[Candidate Auth] Session verification error:", error);
    return null;
  }
}

/**
 * Revoke a candidate session.
 */
export async function revokeCandidateSession(
  candidateId: string,
  token: string,
): Promise<boolean> {
  try {
    const sessions = await db.candidateSession.findMany({
      where: {
        candidateId,
        revokedAt: null,
      },
    });

    for (const session of sessions) {
      const matches = await bcrypt.compare(token, session.tokenHash);
      if (matches) {
        await db.candidateSession.update({
          where: { id: session.id },
          data: { revokedAt: new Date() },
        });
        return true;
      }
    }

    return false;
  } catch (error) {
    console.error("[Candidate Auth] Session revocation error:", error);
    return false;
  }
}
