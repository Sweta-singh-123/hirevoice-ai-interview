import "server-only";
import { createHmac, timingSafeEqual } from "crypto";

/**
 * Short-lived, signed, single-interview session token. Issued once the
 * candidate completes UID + email + OTP verification (see
 * src/server/actions/candidate-verification.ts), so the lobby/system-check/
 * session pages can require proof of a completed verification instead of
 * trusting the UID query parameter alone on every subsequent page load.
 *
 * Deliberately a lightweight HMAC-signed token rather than a full JWT
 * library — the payload is trivial (one id + one expiry) and doesn't need
 * a new dependency to sign and verify safely.
 */

const SESSION_TTL_MS = 2 * 60 * 60 * 1000; // 2 hours — enough to complete lobby, system check, and the interview itself
export const CANDIDATE_SESSION_COOKIE = "enfec_interview_session";

function getSigningSecret(): string {
  const secret = process.env.AUTH_SECRET;
  if (!secret) {
    throw new Error(
      "AUTH_SECRET is not configured; cannot issue or verify candidate interview session tokens.",
    );
  }
  return secret;
}

function sign(payload: string): string {
  return createHmac("sha256", getSigningSecret()).update(payload).digest("base64url");
}

export function createInterviewSessionToken(interviewId: string): {
  token: string;
  maxAgeSeconds: number;
} {
  const expiresAt = Date.now() + SESSION_TTL_MS;
  const payload = `${interviewId}.${expiresAt}`;
  const token = `${Buffer.from(payload, "utf8").toString("base64url")}.${sign(payload)}`;
  return { token, maxAgeSeconds: Math.floor(SESSION_TTL_MS / 1000) };
}

/**
 * Verifies a token was (a) signed by us, (b) not expired, and (c) issued for
 * this exact interviewId — a token for one interview cannot be reused to
 * access another, even before it expires.
 */
export function verifyInterviewSessionToken(
  token: string | undefined | null,
  interviewId: string,
): boolean {
  if (!token) return false;

  const [payloadB64, signature] = token.split(".");
  if (!payloadB64 || !signature) return false;

  let payload: string;
  try {
    payload = Buffer.from(payloadB64, "base64url").toString("utf8");
  } catch {
    return false;
  }

  const expectedSignature = sign(payload);
  const providedBuf = Buffer.from(signature);
  const expectedBuf = Buffer.from(expectedSignature);
  if (providedBuf.length !== expectedBuf.length || !timingSafeEqual(providedBuf, expectedBuf)) {
    return false;
  }

  const [tokenInterviewId, expiresAtRaw] = payload.split(".");
  const expiresAt = Number(expiresAtRaw);
  if (!tokenInterviewId || !Number.isFinite(expiresAt)) return false;
  if (Date.now() > expiresAt) return false;
  if (tokenInterviewId !== interviewId) return false;

  return true;
}
