import { cookies } from "next/headers";
import { db } from "@/server/db";
import { verifyInterviewSessionToken } from "@/server/candidate-session";
import { getCurrentQuestion } from "@/server/data/interview-session";
import { getTextToSpeechProvider } from "@/server/voice/get-provider";
import { ttsAudioCache } from "@/server/voice/cache";
import { checkVoiceTtsLimit, createVoiceRateLimitResponse } from "@/server/voice/rate-limiter";
import type { TextToSpeechInput } from "@/server/voice/types";

/**
 * POST /api/interview/tts
 *
 * Synthesize audio for the current question in the candidate's active interview session.
 *
 * Request body:
 * {
 *   interviewId: string;
 *   sessionId: string;
 * }
 *
 * Response:
 * - 200: audio/wav or audio/mpeg (depending on provider)
 * - 400: invalid request or empty question
 * - 401: invalid session or expired candidate session
 * - 403: candidate not authorized for this interview
 * - 404: interview or session not found
 * - 503: TTS provider unavailable
 */
export async function POST(request: Request) {
  try {
    // Validate candidate session token from cookie
    const cookieStore = await cookies();
    const sessionToken = cookieStore.get("candidate_session")?.value;

    const body = await request.json();
    const { interviewId, sessionId } = body as {
      interviewId?: string;
      sessionId?: string;
    };

    // Validate request parameters
    if (!interviewId || typeof interviewId !== "string") {
      return new Response("Missing or invalid interviewId", { status: 400 });
    }

    if (!sessionId || typeof sessionId !== "string") {
      return new Response("Missing or invalid sessionId", { status: 400 });
    }

    // Verify session token matches interview
    if (!verifyInterviewSessionToken(sessionToken, interviewId)) {
      return new Response("Invalid or expired session", { status: 401 });
    }

    // Load interview with agent and template
    const interview = await db.interview.findUnique({
      where: { id: interviewId },
      include: {
        agent: { include: { AgentVoiceConfig: true } },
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
    const rateLimit = checkVoiceTtsLimit(sessionId);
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

    // Validate agent and voice config
    if (!interview.agent || !interview.agent.AgentVoiceConfig) {
      return new Response("Agent voice configuration not found", { status: 400 });
    }

    const voiceConfig = interview.agent.AgentVoiceConfig;

    // Prepare TTS input
    const ttsInput: TextToSpeechInput = {
      text: currentQuestion.prompt,
      language: voiceConfig.language,
      speaker: voiceConfig.speaker,
      model: voiceConfig.model,
      speakingRate: voiceConfig.speakingRate ?? undefined,
      pitch: voiceConfig.pitch ?? undefined,
    };

    // Check cache first
    const cached = ttsAudioCache.get(
      voiceConfig.provider.toLowerCase(),
      voiceConfig.model,
      voiceConfig.speaker,
      voiceConfig.language,
      currentQuestion.prompt,
    );

    if (cached) {
      return new Response(cached, {
        status: 200,
        headers: {
          "Content-Type": "audio/wav",
          "Cache-Control": "private, max-age=3600",
          "X-TTS-Source": "cache",
        },
      });
    }

    // Synthesize audio
    const provider = getTextToSpeechProvider();
    const result = await provider.synthesizeSpeech(ttsInput);

    // Cache the result
    ttsAudioCache.set(
      voiceConfig.provider.toLowerCase(),
      voiceConfig.model,
      voiceConfig.speaker,
      voiceConfig.language,
      currentQuestion.prompt,
      result.audio,
      result.mimeType,
    );

    return new Response(result.audio, {
      status: 200,
      headers: {
        "Content-Type": result.mimeType,
        "Cache-Control": "private, max-age=3600",
        "X-TTS-Provider": result.provider,
      },
    });
  } catch (error) {
    console.error("[TTS Route] Error:", error);

    if (error instanceof Error) {
      if (error.message.includes("Network") || error.message.includes("timeout")) {
        return new Response("TTS provider unavailable", { status: 503 });
      }

      if (error.message.includes("not configured")) {
        return new Response("TTS not configured", { status: 503 });
      }
    }

    return new Response("Internal server error", { status: 500 });
  }
}
