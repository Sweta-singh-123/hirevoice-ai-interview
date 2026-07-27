import { cookies } from "next/headers";
import { db } from "@/server/db";
import { verifyInterviewSessionToken } from "@/server/candidate-session";
import { getCurrentQuestion } from "@/server/data/interview-session";
import { getSpeechToTextProvider } from "@/server/voice/get-stt-provider";
import { checkVoiceSttLimit, createVoiceRateLimitResponse } from "@/server/voice/rate-limiter";
import { SUPPORTED_AUDIO_MIMES, SttProviderError } from "@/server/voice/stt-types";

/**
 * POST /api/interview/stt
 *
 * Transcribe audio recording from the current interview question.
 *
 * Request:
 * multipart/form-data with:
 * - audio: File (audio blob from MediaRecorder)
 * - interviewId: string
 * - sessionId: string
 * - language: string (optional, defaults to en)
 *
 * Response:
 * - 200: { transcript: string, provider: string, language?: string, ... }
 * - 400: invalid request or empty audio
 * - 401: invalid session or expired candidate session
 * - 403: interview not in progress
 * - 404: interview or session not found
 * - 413: audio file too large
 * - 415: unsupported audio MIME type
 * - 503: STT provider unavailable
 */
export async function POST(request: Request) {
  try {
    // Validate candidate session token
    const cookieStore = await cookies();
    const sessionToken = cookieStore.get("candidate_session")?.value;

    // Parse multipart form data
    const formData = await request.formData();
    const audio = formData.get("audio") as File | null;
    const interviewId = formData.get("interviewId") as string | null;
    const sessionId = formData.get("sessionId") as string | null;
    const language = (formData.get("language") as string | null) || "en";

    // Validate request parameters
    if (!interviewId || typeof interviewId !== "string") {
      return new Response("Missing or invalid interviewId", { status: 400 });
    }

    if (!sessionId || typeof sessionId !== "string") {
      return new Response("Missing or invalid sessionId", { status: 400 });
    }

    if (!audio) {
      return new Response("Missing audio file", { status: 400 });
    }

    // Verify session token matches interview
    if (!verifyInterviewSessionToken(sessionToken, interviewId)) {
      return new Response("Invalid or expired session", { status: 401 });
    }

    // Load interview with template
    const interview = await db.interview.findUnique({
      where: { id: interviewId },
      include: {
        template: { include: { questions: { orderBy: { order: "asc" } } } },
        application: { include: { candidate: true } },
      },
    });

    if (!interview) {
      return new Response("Interview not found", { status: 404 });
    }

    // Verify session exists and belongs to interview
    const session = await db.interviewSession.findUnique({
      where: { id: sessionId },
    });

    if (!session || session.interviewId !== interviewId) {
      return new Response("Session not found or does not match interview", { status: 404 });
    }

    // Check rate limit
    const rateLimit = checkVoiceSttLimit(sessionId);
    if (!rateLimit.allowed) {
      return createVoiceRateLimitResponse(rateLimit.retryAfterSeconds);
    }

    // Verify interview is active
    if (interview.status !== "IN_PROGRESS") {
      return new Response("Interview is not in progress", { status: 403 });
    }

    // Get current question server-side
    const currentQuestion = await getCurrentQuestion(sessionId, interviewId);

    if (!currentQuestion) {
      return new Response("No current question available", { status: 400 });
    }

    // Validate audio MIME type
    const audioMimeType = audio.type.toLowerCase();
    if (!SUPPORTED_AUDIO_MIMES.some((mime) => audioMimeType.startsWith(mime.split(";")[0]))) {
      return new Response(`Unsupported audio format: ${audio.type}`, { status: 415 });
    }

    // Validate audio size (default 25MB)
    const maxBytes = parseInt(process.env.STT_MAX_AUDIO_BYTES || "26214400", 10);
    if (audio.size > maxBytes) {
      return new Response(`Audio exceeds maximum size (${Math.round(maxBytes / 1024 / 1024)}MB)`, {
        status: 413,
      });
    }

    // Convert file to ArrayBuffer
    const audioBuffer = await audio.arrayBuffer();

    if (audioBuffer.byteLength === 0) {
      return new Response("Audio file is empty", { status: 400 });
    }

    // Transcribe audio
    const provider = getSpeechToTextProvider();
    const result = await provider.transcribeAudio({
      audio: audioBuffer,
      mimeType: audioMimeType,
      language,
    });

    return new Response(
      JSON.stringify({
        transcript: result.transcript,
        provider: result.provider,
        language: result.language,
        confidence: result.confidence,
        durationMs: result.durationMs,
      }),
      {
        status: 200,
        headers: {
          "Content-Type": "application/json",
        },
      },
    );
  } catch (error) {
    console.error("[STT Route] Error:", error);

    if (error instanceof SttProviderError) {
      if (error.code === "NETWORK_ERROR" || error.code === "HTTP_503") {
        return new Response("STT provider unavailable", { status: 503 });
      }

      if (error.code === "EMPTY_AUDIO" || error.code === "EMPTY_TRANSCRIPT") {
        return new Response(error.message, { status: 400 });
      }

      if (error.code === "AUDIO_TOO_LARGE") {
        return new Response(error.message, { status: 413 });
      }
    }

    if (error instanceof Error) {
      if (error.message.includes("not configured")) {
        return new Response("STT not configured", { status: 503 });
      }
    }

    return new Response("Internal server error", { status: 500 });
  }
}
