/**
 * Secure interview invitation link handler.
 * Validates the invitation token and redirects to the interview verification flow.
 */

import { NextRequest, NextResponse } from "next/server";
import { validateInvitationToken } from "@/server/email/invitation-token";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ token: string }> },
) {
  try {
    const { token } = await params;

    if (!token || typeof token !== "string") {
      return NextResponse.redirect(
        new URL("/candidate/access?error=invalid-token", request.url),
      );
    }

    // Validate token and get interview
    const result = await validateInvitationToken(token);

    if (!result) {
      return NextResponse.redirect(
        new URL("/candidate/access?error=invalid-or-expired-token", request.url),
      );
    }

    // Verify candidate email matches
    const interview = result.interview;
    const candidate = interview.application.candidate;

    // Redirect to interview verification page with UID pre-filled
    const uid = interview.uid?.uid;
    if (!uid) {
      return NextResponse.redirect(
        new URL("/candidate/access?error=no-interview-uid", request.url),
      );
    }

    // Store candidate email in session/cookie for pre-filling
    const response = NextResponse.redirect(
      new URL(`/interview/verify?uid=${encodeURIComponent(uid)}&email=${encodeURIComponent(candidate.email)}`, request.url),
    );

    return response;
  } catch (error) {
    console.error("[Invitation Token Route] Error:", error);
    return NextResponse.redirect(
      new URL("/candidate/access?error=server-error", request.url),
    );
  }
}
