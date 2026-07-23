"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import {
  mockCandidateResponses,
  mockInterviewQuestions,
  type InterviewSessionContext,
} from "@/lib/interview-session";

type AiState = "speaking" | "listening" | "thinking";
type TranscriptEntry = { speaker: "AI" | "Candidate"; text: string };
type ConnectionStatus = "good" | "reconnecting";

const SPEAKING_MS = 4000;
const LISTENING_MS = 5000;
const THINKING_MS = 1800;

type SessionRoomProps = {
  context: InterviewSessionContext;
};

export function SessionRoom({ context }: SessionRoomProps) {
  const router = useRouter();
  const [connecting, setConnecting] = useState(true);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [aiState, setAiState] = useState<AiState>("speaking");
  const [cycleKey, setCycleKey] = useState(0);
  const [allDone, setAllDone] = useState(false);
  const [transcript, setTranscript] = useState<TranscriptEntry[]>([]);
  const [isMuted, setIsMuted] = useState(false);
  const [showHelp, setShowHelp] = useState(false);
  const [showEndConfirm, setShowEndConfirm] = useState(false);
  const [connectionStatus, setConnectionStatus] = useState<ConnectionStatus>("good");
  const [secondsLeft, setSecondsLeft] = useState(context.durationMinutes * 60);
  const transcriptEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const timer = setTimeout(() => {
      setConnecting(false);
      setTranscript([{ speaker: "AI", text: mockInterviewQuestions[0] }]);
    }, 1200);
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (connecting || allDone) return undefined;

    if (aiState === "speaking") {
      const timer = setTimeout(() => setAiState("listening"), SPEAKING_MS);
      return () => clearTimeout(timer);
    }

    if (aiState === "listening") {
      const timer = setTimeout(() => {
        setTranscript((t) => [
          ...t,
          { speaker: "Candidate", text: mockCandidateResponses[currentIndex] },
        ]);
        setAiState("thinking");
      }, LISTENING_MS);
      return () => clearTimeout(timer);
    }

    const timer = setTimeout(() => {
      if (currentIndex < mockInterviewQuestions.length - 1) {
        const next = currentIndex + 1;
        setCurrentIndex(next);
        setTranscript((t) => [...t, { speaker: "AI", text: mockInterviewQuestions[next] }]);
        setAiState("speaking");
      } else {
        setAllDone(true);
      }
    }, THINKING_MS);
    return () => clearTimeout(timer);
  }, [aiState, cycleKey, connecting, allDone, currentIndex]);

  useEffect(() => {
    if (connecting) return undefined;
    const timer = setInterval(() => {
      setSecondsLeft((s) => (s > 0 ? s - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [connecting]);

  useEffect(() => {
    if (connecting) return undefined;
    const dropTimer = setTimeout(() => setConnectionStatus("reconnecting"), 10000);
    const restoreTimer = setTimeout(() => setConnectionStatus("good"), 14000);
    return () => {
      clearTimeout(dropTimer);
      clearTimeout(restoreTimer);
    };
  }, [connecting]);

  useEffect(() => {
    transcriptEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [transcript]);

  const handleRepeat = () => {
    setTranscript((t) => [
      ...t,
      { speaker: "AI", text: `(Repeating) ${mockInterviewQuestions[currentIndex]}` },
    ]);
    setAiState("speaking");
    setCycleKey((k) => k + 1);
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

  const handleEndInterview = () => {
    router.push(`/interview/complete?uid=${encodeURIComponent(context.uid)}`);
  };

  const minutes = Math.floor(secondsLeft / 60);
  const seconds = secondsLeft % 60;
  const timeLabel = `${minutes}:${seconds.toString().padStart(2, "0")}`;
  const isLowTime = secondsLeft <= 300;

  const progressPercent = Math.round(
    ((currentIndex + (allDone ? 1 : 0)) / mockInterviewQuestions.length) * 100,
  );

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
      {connectionStatus === "reconnecting" ? (
        <div className="bg-amber-50 px-4 py-2 text-center text-sm font-medium text-amber-700">
          Connection lost — attempting to reconnect...
        </div>
      ) : null}

      <div className="flex flex-col gap-3 border-b border-border bg-white px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-8">
        <div>
          <p className="text-sm font-semibold text-foreground">{context.candidateName}</p>
          <p className="text-xs text-muted">
            {context.jobTitle} · {context.uid}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-4 text-xs text-muted">
          <span>
            Question {Math.min(currentIndex + 1, mockInterviewQuestions.length)} of{" "}
            {mockInterviewQuestions.length}
          </span>
          <span
            className={isLowTime ? "font-semibold text-brand-600" : "font-semibold text-foreground"}
          >
            {timeLabel} remaining
          </span>
          <span className="flex items-center gap-1.5">
            <span
              className={`h-2 w-2 rounded-full ${
                connectionStatus === "good" ? "bg-green-500" : "bg-amber-500"
              }`}
            />
            {connectionStatus === "good" ? "Good connection" : "Reconnecting"}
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
          <Card className="bg-white">
            <div className="mb-4 flex items-center justify-between">
              <Badge variant={aiState === "listening" ? "success" : "neutral"}>
                {aiState === "speaking"
                  ? "AI speaking"
                  : aiState === "listening"
                    ? "Listening to you"
                    : "Thinking..."}
              </Badge>
              {isMuted ? <Badge variant="neutral">Muted</Badge> : null}
            </div>

            <p className="text-lg font-semibold leading-relaxed text-foreground sm:text-xl">
              {allDone
                ? "That's the end of the interview. Thank you for your answers."
                : mockInterviewQuestions[currentIndex]}
            </p>

            <div className="mt-6 flex h-16 items-end justify-center gap-1.5">
              {aiState === "thinking" ? (
                <div className="flex items-center gap-2">
                  {[0, 1, 2].map((i) => (
                    <span
                      key={i}
                      className="h-2.5 w-2.5 animate-pulse rounded-full bg-muted"
                      style={{ animationDelay: `${i * 150}ms` }}
                    />
                  ))}
                </div>
              ) : (
                Array.from({ length: 12 }).map((_, i) => (
                  <span
                    key={i}
                    className={`audio-bar w-1.5 rounded-full ${
                      aiState === "speaking" ? "bg-foreground/80" : "bg-brand-300"
                    }`}
                    style={{
                      height: `${16 + (i % 4) * 8}px`,
                      animationDelay: `${i * 80}ms`,
                    }}
                  />
                ))
              )}
            </div>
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
              <Button variant="secondary" size="sm" onClick={() => setIsMuted((m) => !m)}>
                {isMuted ? "Unmute" : "Mute"}
              </Button>
              <Button variant="secondary" size="sm" onClick={handleRepeat} disabled={allDone}>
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
        </div>

        <Card className="flex w-full flex-col bg-white lg:w-96">
          <p className="mb-3 text-xs font-semibold uppercase tracking-wide text-muted">
            Live transcript (mock preview)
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
