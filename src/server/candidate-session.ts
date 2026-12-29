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
export const CANDIDATE_SESSION_COOKIE = "hirevoice_interview_session";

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
 * Verifies a token's signature and expiry and, if valid, returns the
 * interviewId embedded in it — otherwise null. Unlike
 * verifyInterviewSessionToken below, this does not take an "expected"
 * interviewId from the caller; it is the single source of truth for "which
 * interview is this candidate's session for", used by page-level route
 * guards that must not trust a URL/UID parameter as that source instead.
 */
export function getVerifiedInterviewId(token: string | undefined | null): string | null {
  if (!token) return null;

  const [payloadB64, signature] = token.split(".");
  if (!payloadB64 || !signature) return null;

  let payload: string;
  try {
    payload = Buffer.from(payloadB64, "base64url").toString("utf8");
  } catch {
    return null;
  }

  const expectedSignature = sign(payload);
  const providedBuf = Buffer.from(signature);
  const expectedBuf = Buffer.from(expectedSignature);
  if (providedBuf.length !== expectedBuf.length || !timingSafeEqual(providedBuf, expectedBuf)) {
    return null;
  }

  const [tokenInterviewId, expiresAtRaw] = payload.split(".");
  const expiresAt = Number(expiresAtRaw);
  if (!tokenInterviewId || !Number.isFinite(expiresAt)) return null;
  if (Date.now() > expiresAt) return null;

  return tokenInterviewId;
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
  return getVerifiedInterviewId(token) === interviewId;
}
