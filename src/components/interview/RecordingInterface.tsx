"use client";

import { useState } from "react";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { FormStatusBanner } from "@/components/dashboard/FormStatusBanner";
import { useAudioRecording } from "@/lib/useAudioRecording";

type RecordingUIStatus = "idle" | "recording" | "recorded" | "transcribing" | "transcript-ready" | "error";

interface RecordingInterfaceProps {
  onTranscriptReady: (transcript: string) => void;
  onRetry: () => void;
  onError: (error: string) => void;
  disabled?: boolean;
}

/**
 * Audio recording and transcription interface for interview questions.
 * Handles:
 * - MediaRecorder setup and recording
 * - STT transcription via /api/interview/stt
 * - Transcript display
 * - Error handling and retry
 */
export function RecordingInterface({
  onTranscriptReady,
  onRetry,
  onError,
  disabled = false,
}: RecordingInterfaceProps) {
  const recording = useAudioRecording();
  const [transcript, setTranscript] = useState<string | null>(null);
  const [transcriptionError, setTranscriptionError] = useState<string | null>(null);
  const [isTranscribing, setIsTranscribing] = useState(false);
  const [uiStatus, setUiStatus] = useState<RecordingUIStatus>("idle");

  // Update UI status based on recording state
  if (recording.status === "recording" && uiStatus !== "recording") {
    setUiStatus("recording");
  } else if (
    recording.status === "recorded" &&
    !isTranscribing &&
    !transcript &&
    uiStatus !== "recorded"
  ) {
    setUiStatus("recorded");
  } else if (isTranscribing && uiStatus !== "transcribing") {
    setUiStatus("transcribing");
  } else if (transcript && uiStatus !== "transcript-ready") {
    setUiStatus("transcript-ready");
  } else if (recording.error && uiStatus !== "error") {
    setUiStatus("error");
  }

  const handleStartRecording = async () => {
    setTranscript(null);
    setTranscriptionError(null);
    await recording.startRecording();
  };

  const handleTranscribe = async () => {
    if (!recording.audioBlob || !recording.mimeType) {
      setTranscriptionError("No audio recorded");
      return;
    }

    setIsTranscribing(true);
    setTranscriptionError(null);

    try {
      const formData = new FormData();
      formData.append("audio", recording.audioBlob, "audio.webm");
      formData.append("interviewId", window.location.pathname.match(/interview\/session/)?.[0] ? "current" : "");
      formData.append("sessionId", window.location.pathname.match(/interview\/session/)?.[0] ? "current" : "");
      formData.append("language", "en");

      // Get interview and session IDs from props or context
      // For now, rely on server-side validation via session token
      const response = await fetch("/api/interview/stt", {
        method: "POST",
        body: formData,
      });

      if (!response.ok) {
        const errorText = await response.text();
        throw new Error(`Transcription failed: ${response.status} ${errorText}`);
      }

      const result = await response.json();

      if (!result.transcript) {
        throw new Error("Empty transcript received");
      }

      setTranscript(result.transcript);
      onTranscriptReady(result.transcript);
    } catch (error) {
      const message = error instanceof Error ? error.message : "Transcription failed";
      setTranscriptionError(message);
      onError(message);
    } finally {
      setIsTranscribing(false);
    }
  };

  const handleRetry = () => {
    recording.retryRecording();
    setTranscript(null);
    setTranscriptionError(null);
    onRetry();
  };

  if (!recording.isSupported) {
    return (
      <Card className="bg-white border-red-200">
        <FormStatusBanner
          variant="error"
          message="Audio recording is not supported in your browser. Please use a modern browser (Chrome, Firefox, Safari, Edge)."
        />
      </Card>
    );
  }

  return (
    <Card className="bg-white">
      <div className="mb-4 flex items-center justify-between">
        <h3 className="text-sm font-semibold text-foreground">Record Your Answer</h3>
        <Badge
          variant={
            uiStatus === "recording"
              ? "success"
              : uiStatus === "transcribing"
                ? "neutral"
                : uiStatus === "error"
                  ? "warning"
                  : "neutral"
          }
        >
          {uiStatus === "recording"
            ? `Recording... ${recording.durationSeconds}s`
            : uiStatus === "transcribing"
              ? "Transcribing..."
              : uiStatus === "transcript-ready"
                ? "Ready to submit"
                : uiStatus === "error"
                  ? "Error"
                  : "Ready"}
        </Badge>
      </div>

      {recording.error && (
        <div className="mb-4">
          <FormStatusBanner variant="error" message={recording.error.message} />
        </div>
      )}

      {transcriptionError && (
        <div className="mb-4">
          <FormStatusBanner variant="error" message={transcriptionError} />
        </div>
      )}

      <div className="flex flex-wrap gap-2 mb-4">
        {uiStatus === "idle" && (
          <Button
            type="button"
            variant="primary"
            size="sm"
            onClick={handleStartRecording}
            disabled={disabled}
          >
            Start Recording
          </Button>
        )}

        {uiStatus === "recording" && (
          <Button type="button" variant="secondary" size="sm" onClick={() => recording.stopRecording()}>
            Stop Recording
          </Button>
        )}

        {uiStatus === "recorded" && (
          <>
            <Button
              type="button"
              variant="primary"
              size="sm"
              onClick={handleTranscribe}
              disabled={isTranscribing || disabled}
            >
              {isTranscribing ? "Transcribing..." : "Transcribe"}
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={handleRetry}
              disabled={isTranscribing}
            >
              Record Again
            </Button>
          </>
        )}

        {uiStatus === "transcript-ready" && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={handleRetry}
            disabled={disabled}
          >
            Record New Answer
          </Button>
        )}
      </div>

      {transcript && (
        <div className="p-3 bg-surface-muted rounded-lg">
          <p className="text-xs font-semibold text-muted mb-2">Your Transcript</p>
          <p className="text-sm text-foreground leading-relaxed">{transcript}</p>
        </div>
      )}
    </Card>
  );
}
