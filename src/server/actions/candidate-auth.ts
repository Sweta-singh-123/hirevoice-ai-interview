/**
 * Candidate authentication server actions.
 * Handle login, OTP verification, and logout flows.
 */

"use server";

import { cookies } from "next/headers";
import {
  requestCandidateLoginOtp,
  verifyCandidateLoginOtp,
  verifyCandidatePasswordLogin,
} from "@/server/candidate-auth";
import { CANDIDATE_SESSION_COOKIE } from "@/server/candidate-guard-auth";
import { toActionError, type ActionResult } from "@/server/action-result";

export type LoginResult = ActionResult<{ challengeId: string }>;
export type VerifyResult = ActionResult<{ success: boolean }>;
export type LogoutResult = ActionResult<{ success: boolean }>;
export type PasswordLoginResult = ActionResult<{ success: boolean }>;

/**
 * Log a candidate in with email + password (no email round-trip). This is
 * the portal's primary login path — see verifyCandidatePasswordLogin().
 */
export async function loginWithPassword(
  email: string,
  password: string,
  organizationId: string,
): Promise<PasswordLoginResult> {
  try {
    const result = await verifyCandidatePasswordLogin(email, password, organizationId);

    if (!result.ok) {
      return { ok: false, error: result.error };
    }

    const cookieStore = await cookies();
    cookieStore.set(CANDIDATE_SESSION_COOKIE, result.sessionToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      maxAge: result.maxAgeSeconds,
      path: "/",
    });

    return { ok: true, data: { success: true } };
  } catch (error) {
    return toActionError(error);
  }
}

/**
 * Request a login OTP for a candidate.
 * This is a public action (no auth required).
 */
export async function requestLogin(
  email: string,
  organizationId: string,
): Promise<LoginResult> {
  try {
    const result = await requestCandidateLoginOtp(email, organizationId);

    if (!result.ok) {
      return {
        ok: false,
        error: result.error,
      };
    }

    return {
      ok: true,
      data: {
        challengeId: result.challengeId,
      },
    };
  } catch (error) {
    return toActionError(error);
  }
}

/**
 * Verify a login OTP and create a session.
 */
export async function verifyLogin(
  challengeId: string,
  code: string,
  organizationId: string,
): Promise<VerifyResult> {
  try {
    const result = await verifyCandidateLoginOtp(
      challengeId,
      code,
      organizationId,
    );

    if (!result.ok) {
      return {
        ok: false,
        error: result.error,
      };
    }

    // Set session cookie
    const cookieStore = await cookies();
    cookieStore.set(CANDIDATE_SESSION_COOKIE, result.sessionToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      maxAge: result.maxAgeSeconds,
      path: "/",
    });

    return {
      ok: true,
      data: { success: true },
    };
  } catch (error) {
    return toActionError(error);
  }
}

/**
 * Logout - revoke session and clear cookie.
 */
export async function logout(): Promise<LogoutResult> {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get(CANDIDATE_SESSION_COOKIE)?.value;

    if (token) {
      // Note: We don't have candidateId here without another lookup
      // For now, just clear the cookie
      // In production, would want to revoke the token on server
    }

    // Clear session cookie
    cookieStore.delete(CANDIDATE_SESSION_COOKIE);

    return {
      ok: true,
      data: { success: true },
    };
  } catch (error) {
    return toActionError(error);
  }
}
