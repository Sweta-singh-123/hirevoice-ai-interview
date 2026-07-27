"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { FormStatusBanner } from "@/components/dashboard/FormStatusBanner";
import type { InterviewSessionContext } from "@/lib/interview-session";
import { useAudioPlayback } from "@/lib/useAudioPlayback";
import { RecordingInterface } from "./RecordingInterface";
import { startInterviewSession, saveInterviewAnswer, endInterviewSession } from "@/server/actions/interview-session";

type TranscriptEntry = { speaker: "AI" | "Candidate"; text: string };

type RealSessionRoomProps = {
  context: InterviewSessionContext;
  interviewId: string;
  templateQuestions: Array<{ id: string; order: number; prompt: string }>;
  agentName: string;
};

const SPEAKING_MS = 4000;
const LISTENING_MS = 5000;
const THINKING_MS = 1800;

export function RealSessionRoom({
  context,
  interviewId,
  templateQuestions,
  agentName,
}: RealSessionRoomProps) {
  const router = useRouter();
  const audio = useAudioPlayback();
  const [connecting, setConnecting] = useState(true);
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
  const [aiState, setAiState] = useState<"speaking" | "listening" | "thinking">("speaking");
  const [transcript, setTranscript] = useState<TranscriptEntry[]>([]);
  const [currentAnswer, setCurrentAnswer] = useState("");
  const [showHelp, setShowHelp] = useState(false);
  const [showEndConfirm, setShowEndConfirm] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(context.durationMinutes * 60);
  const [isSubmittingAnswer, setIsSubmittingAnswer] = useState(false);
  const [startedAt, setStartedAt] = useState<Date | null>(null);
  const [audioError, setAudioError] = useState<string | null>(null);
  const [recordedTranscript, setRecordedTranscript] = useState<string | null>(null);
  const [useRecording, setUseRecording] = useState(false);
  const transcriptEndRef = useRef<HTMLDivElement | null>(null);

  const currentQuestion = templateQuestions[currentQuestionIndex];
  const allDone = currentQuestionIndex >= templateQuestions.length;

  // Initialize/resume session
  useEffect(() => {
    async function initSession() {
      const result = await startInterviewSession(interviewId);
      if (result.ok) {
        setSessionId(result.data.sessionId);
        setCurrentQuestionIndex(result.data.currentQuestionOrder);

        // If resuming, restore answered questions to transcript
        if (result.data.answeredQuestions.length > 0) {
          const newTranscript: TranscriptEntry[] = [];
          result.data.answeredQuestions.forEach((answered) => {
            const q = templateQuestions[answered.questionOrder];
            if (q) {
              newTranscript.push({ speaker: "AI", text: q.prompt });
              newTranscript.push({ speaker: "Candidate", text: answered.answerText ?? "" });
            }
          });
          // Add current question if there is one
          if (result.data.currentQuestionOrder < templateQuestions.length) {
            newTranscript.push({ speaker: "AI", text: templateQuestions[result.data.currentQuestionOrder]?.prompt ?? "" });
          }
          setTranscript(newTranscript);
        } else {
          // New session
          setTranscript([{ speaker: "AI", text: currentQuestion?.prompt ?? "" }]);
        }

        setConnecting(false);
      } else {
        console.error("Failed to start session:", result.error);
      }
    }
    initSession();
  }, [interviewId, currentQuestion?.prompt, templateQuestions]);

  // Timer countdown
  useEffect(() => {
    if (connecting) return undefined;
    const timer = setInterval(() => {
      setSecondsLeft((s) => (s > 0 ? s - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [connecting]);

  // AI state machine
  useEffect(() => {
    if (connecting || !sessionId || !currentQuestion || allDone) return;

    if (aiState === "speaking") {
      const timer = setTimeout(() => setAiState("listening"), SPEAKING_MS);
      return () => clearTimeout(timer);
    }

    if (aiState === "listening") {
      const timer = setTimeout(() => {
        setAiState("thinking");
      }, LISTENING_MS);
      return () => clearTimeout(timer);
    }

    const timer = setTimeout(() => {
      if (currentQuestionIndex < templateQuestions.length - 1) {
        const next = currentQuestionIndex + 1;
        setCurrentQuestionIndex(next);
        setTranscript((t) => [...t, { speaker: "AI", text: templateQuestions[next].prompt }]);
        setAiState("speaking");
      }
    }, THINKING_MS);
    return () => clearTimeout(timer);
  }, [aiState, connecting, allDone, currentQuestionIndex, sessionId, currentQuestion, templateQuestions]);

  useEffect(() => {
    transcriptEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [transcript]);

  const handlePlayQuestion = async () => {
    if (!sessionId || !currentQuestion) return;

    try {
      setAudioError(null);
      // Fetch audio from TTS endpoint
      const ttsResponse = await fetch("/api/interview/tts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ interviewId, sessionId }),
      });

      if (!ttsResponse.ok) {
        const error = await ttsResponse.text();
        setAudioError(`TTS error: ${error}`);
        return;
      }

      const blob = await ttsResponse.blob();
      const audioUrl = URL.createObjectURL(blob);

      // Stop previous audio and play new
      audio.stop();
      await audio.play(audioUrl);
    } catch (err) {
      const message = err instanceof Error ? err.message : "Failed to play audio";
      setAudioError(message);
      console.error("Failed to play question audio:", err);
    }
  };

  const handleNextQuestion = async () => {
    if (!sessionId || !currentQuestion || isSubmittingAnswer) return;

    setIsSubmittingAnswer(true);

    // Use recorded transcript if available, otherwise use typed answer
    const answerText = recordedTranscript || currentAnswer;
    const inputMode = recordedTranscript ? ("VOICE" as const) : ("TYPED" as const);

    if (!answerText.trim()) {
      setIsSubmittingAnswer(false);
      return;
    }

    const result = await saveInterviewAnswer({
      interviewId,
      sessionId,
      questionId: currentQuestion.id,
      questionOrder: currentQuestionIndex,
      answerText,
      inputMode,
      startedAt: startedAt ?? new Date(),
      submittedAt: new Date(),
      durationSeconds: startedAt ? Math.floor((Date.now() - startedAt.getTime()) / 1000) : 0,
    });

    setIsSubmittingAnswer(false);

    if (result.ok) {
      // Add answer to transcript
      setTranscript((t) => [...t, { speaker: "Candidate", text: answerText }]);
      setCurrentAnswer("");
      setRecordedTranscript(null);
      setStartedAt(null);
      setUseRecording(false);

      if (result.data.isComplete) {
        // All questions answered, mark as complete
        audio.stop();
        await endInterviewSession(interviewId, sessionId);
        router.push(`/interview/complete?uid=${encodeURIComponent(context.uid)}`);
      } else if (currentQuestionIndex < templateQuestions.length - 1) {
        // Move to next question
        audio.stop();
        setCurrentQuestionIndex(currentQuestionIndex + 1);
        setAiState("speaking");
      }
    } else {
      console.error("Failed to save answer:", result.error);
    }
  };

  const handleRepeat = () => {
    setTranscript((t) => [
      ...t,
      { speaker: "AI", text: `(Repeating) ${currentQuestion?.prompt ?? ""}` },
    ]);
    setAiState("speaking");
  };

  const handleClarification = () => {
    setTranscript((t) => [
      ...t,
      { speaker: "Candidate", text: "Could you clarify the question?" },
      {
        speaker: "AI",
        text: "Sure — feel free to focus on your most relevant example and walk me through your thinking.",
      },
    ]);
  };

  const handleEndInterview = async () => {
    if (!sessionId) return;

    const result = await endInterviewSession(interviewId, sessionId);
    if (result.ok) {
      router.push(`/interview/complete?uid=${encodeURIComponent(context.uid)}`);
    } else {
      console.error("Failed to end session:", result.error);
    }
  };

  const handleAnswerChange = (text: string) => {
    if (!startedAt) {
      setStartedAt(new Date());
    }
    setCurrentAnswer(text);
  };

  const minutes = Math.floor(secondsLeft / 60);
  const seconds = secondsLeft % 60;
  const timeLabel = `${minutes}:${seconds.toString().padStart(2, "0")}`;
  const isLowTime = secondsLeft <= 300;

  const progressPercent = templateQuestions.length > 0
    ? Math.round(((currentQuestionIndex + (allDone ? 1 : 0)) / templateQuestions.length) * 100)
    : 0;

  if (connecting) {
    return (
      <div className="flex flex-1 items-center justify-center bg-surface-muted">
        <div className="flex flex-col items-center gap-3 text-center">
          <div className="h-10 w-10 animate-spin rounded-full border-2 border-border border-t-brand-500" />
          <p className="text-sm font-medium text-foreground">
            Connecting to your interview session...
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-1 flex-col bg-surface-muted">
      <div className="flex flex-col gap-3 border-b border-border bg-white px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-8">
        <div>
          <p className="text-sm font-semibold text-foreground">{context.candidateName}</p>
          <p className="text-xs text-muted">
            {context.jobTitle} · {agentName}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-4 text-xs text-muted">
          <span>
            Question {Math.min(currentQuestionIndex + 1, templateQuestions.length)} of{" "}
            {templateQuestions.length}
          </span>
          <span
            className={isLowTime ? "font-semibold text-brand-600" : "font-semibold text-foreground"}
          >
            {timeLabel} remaining
          </span>
        </div>
      </div>

      <div className="h-1 w-full bg-border">
        <div
          className="h-full bg-brand-500 transition-all duration-500"
          style={{ width: `${progressPercent}%` }}
        />
      </div>

      <div className="flex flex-1 flex-col gap-6 p-4 sm:p-8 lg:flex-row">
        <div className="flex flex-1 flex-col gap-6">
          {audioError && (
            <FormStatusBanner
              variant="error"
              message={`Voice unavailable — ${audioError}. You can read the question below.`}
            />
          )}

          <Card className="bg-white">
            <div className="mb-4 flex items-center justify-between">
              <Badge variant={aiState === "speaking" ? "success" : "neutral"}>
                {aiState === "speaking" ? "AI speaking" : aiState === "listening" ? "Listening" : "Thinking"}
              </Badge>
              {!allDone && (
                <div className="flex items-center gap-2">
                  {audio.state === "loading" && (
                    <span className="text-xs text-muted">Loading audio...</span>
                  )}
                  {audio.state === "playing" && (
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => audio.pause()}
                    >
                      Pause
                    </Button>
                  )}
                  {["idle", "completed", "error", "paused"].includes(audio.state) && (
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={handlePlayQuestion}
                    >
                      {audio.state === "paused" ? "Resume" : "Play question"}
                    </Button>
                  )}
                </div>
              )}
            </div>

            <p className="text-lg font-semibold leading-relaxed text-foreground sm:text-xl">
              {allDone
                ? "That's the end of the interview. Thank you for your answers."
                : currentQuestion?.prompt ?? "Loading question..."}
            </p>
          </Card>

          {showHelp ? (
            <Card className="border-brand-200 bg-brand-50">
              <p className="text-sm font-semibold text-foreground">Need technical help?</p>
              <p className="mt-1 text-sm text-muted">
                Contact support at support@enfec.example. You can keep going once you&apos;re ready.
              </p>
              <Button
                variant="secondary"
                size="sm"
                className="mt-3"
                onClick={() => setShowHelp(false)}
              >
                Dismiss
              </Button>
            </Card>
          ) : null}

          {showEndConfirm ? (
            <Card className="bg-white">
              <p className="text-sm font-semibold text-foreground">End this interview?</p>
              <p className="mt-1 text-sm text-muted">
                You won&apos;t be able to resume once you end the session.
              </p>
              <div className="mt-4 flex gap-3">
                <Button variant="secondary" size="sm" onClick={() => setShowEndConfirm(false)}>
                  Cancel
                </Button>
                <Button variant="primary" size="sm" onClick={handleEndInterview}>
                  End Interview
                </Button>
              </div>
            </Card>
          ) : (
            <div className="flex flex-wrap gap-3">
              <Button
                variant="secondary"
                size="sm"
                onClick={handleRepeat}
                disabled={allDone}
              >
                Repeat question
              </Button>
              <Button
                variant="secondary"
                size="sm"
                onClick={handleClarification}
                disabled={allDone}
              >
                Request clarification
              </Button>
              <Button variant="ghost" size="sm" onClick={() => setShowHelp(true)}>
                Technical help
              </Button>
              <Button
                variant="dark"
                size="sm"
                onClick={() => setShowEndConfirm(true)}
                className="sm:ml-auto"
              >
                End Interview
              </Button>
            </div>
          )}

          {!useRecording ? (
            <>
              <Card className="bg-white">
                <label className="mb-2 block text-xs font-semibold uppercase tracking-wide text-muted">
                  Your answer
                </label>
                <textarea
                  value={currentAnswer}
                  onChange={(e) => handleAnswerChange(e.target.value)}
                  disabled={allDone}
                  className="min-h-24 w-full resize-none rounded border border-border bg-white p-3 text-sm text-foreground placeholder-muted focus:outline-none focus:ring-2 focus:ring-brand-500"
                  placeholder="Type your answer here..."
                />
                <div className="mt-3 flex gap-2">
                  <Button
                    className="flex-1"
                    disabled={allDone || isSubmittingAnswer || !currentAnswer.trim()}
                    onClick={handleNextQuestion}
                  >
                    {isSubmittingAnswer ? "Saving..." : allDone ? "Interview complete" : "Next question"}
                  </Button>
                  <Button
                    variant="secondary"
                    className="flex-1"
                    disabled={allDone}
                    onClick={() => setUseRecording(true)}
                  >
                    Use Recording
                  </Button>
                </div>
              </Card>
            </>
          ) : (
            <>
              <RecordingInterface
                onTranscriptReady={(transcript) => {
                  setRecordedTranscript(transcript);
                }}
                onRetry={() => {
                  setRecordedTranscript(null);
                }}
                onError={(error) => {
                  console.error("Recording error:", error);
                }}
                disabled={allDone}
              />
              <Card className="bg-white">
                <div className="flex gap-2">
                  <Button
                    className="flex-1"
                    disabled={allDone || isSubmittingAnswer || !recordedTranscript}
                    onClick={handleNextQuestion}
                  >
                    {isSubmittingAnswer ? "Saving..." : "Submit Answer"}
                  </Button>
                  <Button
                    variant="secondary"
                    className="flex-1"
                    disabled={allDone}
                    onClick={() => {
                      setUseRecording(false);
                      setRecordedTranscript(null);
                    }}
                  >
                    Use Text
                  </Button>
                </div>
              </Card>
            </>
          )}
        </div>

        <Card className="flex w-full flex-col bg-white lg:w-96">
          <p className="mb-3 text-xs font-semibold uppercase tracking-wide text-muted">
            Interview transcript
          </p>
          {transcript.length === 0 ? (
            <p className="text-sm text-muted">
              Transcript will appear here once the interview begins.
            </p>
          ) : (
            <div className="flex max-h-96 flex-col gap-3 overflow-y-auto pr-1">
              {transcript.map((entry, index) => (
                <div key={index} className={entry.speaker === "AI" ? "text-left" : "text-right"}>
                  <span className="text-xs font-semibold uppercase tracking-wide text-muted">
                    {entry.speaker}
                  </span>
                  <p
                    className={`mt-1 inline-block rounded-lg px-3 py-2 text-sm ${
                      entry.speaker === "AI"
                        ? "bg-surface-muted text-foreground"
                        : "bg-brand-50 text-foreground"
                    }`}
                  >
                    {entry.text}
                  </p>
                </div>
              ))}
              <div ref={transcriptEndRef} />
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}
