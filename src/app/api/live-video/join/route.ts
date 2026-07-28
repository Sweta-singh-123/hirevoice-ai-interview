import { NextRequest, NextResponse } from "next/server";
import { generateJoinToken } from "@/server/actions/live-video-interviews";
import { LIVEKIT_URL } from "@/lib/livekit-client";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { interviewId, role } = body;

    if (!interviewId || !role) {
      return NextResponse.json({ error: "Missing required parameters" }, { status: 400 });
    }

    if (!["recruiter", "candidate"].includes(role)) {
      return NextResponse.json({ error: "Invalid role" }, { status: 400 });
    }

    const result = await generateJoinToken(interviewId, role);

    if (!result.ok) {
      return NextResponse.json({ error: result.error }, { status: 403 });
    }

    return NextResponse.json({
      token: result.data.token,
      roomName: result.data.roomName,
      serverUrl: LIVEKIT_URL,
    });
  } catch (error) {
    console.error("Failed to generate join token:", error);
    return NextResponse.json(
      { error: "Failed to generate token" },
      { status: 500 },
    );
  }
}
