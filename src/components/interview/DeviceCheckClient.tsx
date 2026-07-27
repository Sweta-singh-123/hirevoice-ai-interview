/* eslint-disable @typescript-eslint/no-explicit-any, react-hooks/set-state-in-effect */
"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Badge } from "@/components/ui/Badge";
import type { BadgeVariant } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Container } from "@/components/ui/Container";
import { FormStatusBanner } from "@/components/dashboard/FormStatusBanner";
import { completeDeviceCheck } from "@/server/actions/candidate-verification";
import type { InterviewSessionContext } from "@/lib/interview-session";

type CheckId = "microphone" | "internet" | "browser";
type CheckStatus = "pending" | "checking" | "passed" | "permission-denied" | "failed";

const checkLabels: Record<CheckId, string> = {
  microphone: "Microphone",
  internet: "Internet connection",
  browser: "Browser compatibility",
};

const statusBadge: Record<CheckStatus, { variant: BadgeVariant; label: string }> = {
  pending: { variant: "neutral", label: "Pending" },
  checking: { variant: "neutral", label: "Checking..." },
  passed: { variant: "success", label: "Passed" },
  "permission-denied": { variant: "warning", label: "Permission denied" },
  failed: { variant: "warning", label: "Failed" },
};

const initialStatuses: Record<CheckId, CheckStatus> = {
  microphone: "pending",
  internet: "pending",
  browser: "pending",
};

type RecordingState = "idle" | "recording" | "recorded" | "playing";

type DeviceCheckClientProps = {
  context: InterviewSessionContext;
  interviewId: string;
};

export function DeviceCheckClient({ context, interviewId }: DeviceCheckClientProps) {
  const router = useRouter();
  const [statuses, setStatuses] = useState<Record<CheckId, CheckStatus>>(initialStatuses);
  const [recordingState, setRecordingState] = useState<RecordingState>("idle");
  const [recordingProgress, setRecordingProgress] = useState(0);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [microphoneLevel, setMicrophoneLevel] = useState(0);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  // Check browser compatibility
  useEffect(() => {
    setStatuses((s) => ({ ...s, browser: "checking" }));
    const hasMediaDevices = !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia);
    const hasAudio = !!window.AudioContext || !!(window as any).webkitAudioContext;
    if (hasMediaDevices && hasAudio) {
      setStatuses((s) => ({ ...s, browser: "passed" }));
    } else {
      setStatuses((s) => ({ ...s, browser: "failed" }));
    }
  }, []);

  // Check internet connection
  useEffect(() => {
    setStatuses((s) => ({ ...s, internet: "checking" }));
    const isOnline = navigator.onLine;
    if (isOnline) {
      setStatuses((s) => ({ ...s, internet: "passed" }));
    } else {
      setStatuses((s) => ({ ...s, internet: "failed" }));
    }
    const handleOnline = () => setStatuses((s) => ({ ...s, internet: "passed" }));
    const handleOffline = () => setStatuses((s) => ({ ...s, internet: "failed" }));
    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);
    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, []);

  // Check microphone permission and access
  const checkMicrophone = async () => {
    setStatuses((s) => ({ ...s, microphone: "checking" }));
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      stream.getTracks().forEach((track) => track.stop());
      setStatuses((s) => ({ ...s, microphone: "passed" }));
      return true;
    } catch (error: any) {
      if (error.name === "NotAllowedError") {
        setStatuses((s) => ({ ...s, microphone: "permission-denied" }));
      } else {
        setStatuses((s) => ({ ...s, microphone: "failed" }));
      }
      return false;
    }
  };

  useEffect(() => {
    checkMicrophone();
  }, []);

  const handleGrantMicrophone = async () => {
    await checkMicrophone();
  };

  const handleRecord = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const audioContext = new (window.AudioContext || (window as any).webkitAudioContext)();
      const analyser = audioContext.createAnalyser();
      const source = audioContext.createMediaStreamSource(stream);
      source.connect(analyser);
      analyser.fftSize = 256;

      const recorder = new MediaRecorder(stream);
      const chunks: BlobPart[] = [];

      recorder.ondataavailable = (e) => chunks.push(e.data);
      recorder.onstop = () => {
        const blob = new Blob(chunks, { type: "audio/webm" });
        const url = URL.createObjectURL(blob);
        setAudioUrl(url);
        stream.getTracks().forEach((track) => track.stop());
        audioContext.close();
      };

      recorder.start();
      setRecordingState("recording");

      const duration = 3000; // 3 seconds
      let progress = 0;
      const interval = setInterval(() => {
        // Real microphone level detection using Web Audio API
        const dataArray = new Uint8Array(analyser.frequencyBinCount);
        analyser.getByteFrequencyData(dataArray);
        const average = dataArray.reduce((a, b) => a + b) / dataArray.length;
        setMicrophoneLevel(average / 255);

        progress += 100 / 30;
        setRecordingProgress(Math.min(progress, 100));
      }, 100);

      setTimeout(() => {
        clearInterval(interval);
        recorder.stop();
        setRecordingState("recorded");
        setMicrophoneLevel(0);
      }, duration);
    } catch (error) {
      console.error("Recording error:", error);
      setRecordingState("idle");
    }
  };

  const handlePlay = () => {
    if (audioUrl) {
      const audio = new Audio(audioUrl);
      setRecordingState("playing");
      audio.onended = () => setRecordingState("recorded");
      audio.play();
    }
  };

  const handleRecordAgain = () => {
    setRecordingState("idle");
    setRecordingProgress(0);
    if (audioUrl) {
      URL.revokeObjectURL(audioUrl);
    }
    setAudioUrl(null);
  };

  const allPassed = (Object.keys(checkLabels) as CheckId[]).every(
    (id) => statuses[id] === "passed",
  );

  const microphoneReady = statuses.microphone === "passed";

  const handleContinue = async () => {
    if (!allPassed || isSubmitting) return;

    setIsSubmitting(true);
    setSubmitError(null);

    try {
      const result = await completeDeviceCheck(interviewId);
      if (!result.ok) {
        setSubmitError(result.error);
        setIsSubmitting(false);
        return;
      }

      // Device check completed successfully, redirect to lobby
      router.push(`/interview/lobby?uid=${encodeURIComponent(context.uid)}`);
    } catch (error) {
      console.error("Device check completion error:", error);
      setSubmitError("Unable to save device check. Please try again.");
      setIsSubmitting(false);
    }
  };

  return (
    <section className="flex flex-1 items-center justify-center bg-surface-muted py-16">
      <Container className="flex justify-center">
        <Card className="w-full max-w-2xl bg-white hover:shadow-sm">
          {submitError && (
            <div className="mb-4">
              <FormStatusBanner variant="error" message={submitError} />
            </div>
          )}

          <div className="mb-6 text-center">
            <h1 className="text-2xl font-semibold tracking-tight text-foreground">
              Voice Interview Setup Check
            </h1>
            <p className="mt-2 text-sm text-muted">
              We&apos;re checking your microphone and connection so your AI voice interview runs smoothly.
            </p>
          </div>

          <div className="flex flex-col divide-y divide-border rounded-lg border border-border">
            {(Object.keys(checkLabels) as CheckId[]).map((id) => {
              const status = statuses[id];
              const badge = statusBadge[status];
              return (
                <div key={id} className="flex items-center justify-between px-4 py-3">
                  <span className="text-sm font-medium text-foreground">{checkLabels[id]}</span>
                  <div className="flex items-center gap-3">
                    <Badge variant={badge.variant}>{badge.label}</Badge>
                    {id === "microphone" && status === "permission-denied" ? (
                      <Button variant="secondary" size="sm" onClick={handleGrantMicrophone}>
                        Allow microphone
                      </Button>
                    ) : null}
                  </div>
                </div>
              );
            })}
          </div>

          <div className="mt-4 flex flex-wrap gap-3">
            <Badge variant={microphoneReady ? "success" : "neutral"}>
              Microphone: {microphoneReady ? "Ready" : "Pending"}
            </Badge>
          </div>

          <div className="mt-6 rounded-lg border border-border p-4">
            <h2 className="text-sm font-semibold text-foreground">Test your microphone</h2>
            <p className="mt-1 text-sm text-muted">
              Record a short clip and play it back to confirm your microphone and speakers work.
            </p>

            {recordingState !== "idle" ? (
              <div className="mt-4 space-y-3">
                <div>
                  <p className="text-xs font-medium text-muted mb-2">Recording progress</p>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-surface-muted">
                    <div
                      className="h-full rounded-full bg-brand-500 transition-all duration-200"
                      style={{ width: `${recordingProgress}%` }}
                    />
                  </div>
                </div>

                {recordingState === "recording" && (
                  <div>
                    <p className="text-xs font-medium text-muted mb-2">Microphone level</p>
                    <div className="h-1 w-full overflow-hidden rounded-full bg-surface-muted">
                      <div
                        className="h-full rounded-full bg-green-500 transition-all duration-100"
                        style={{ width: `${microphoneLevel * 100}%` }}
                      />
                    </div>
                  </div>
                )}
              </div>
            ) : null}

            <div className="mt-4 flex flex-wrap gap-3">
              {recordingState === "idle" ? (
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={handleRecord}
                  disabled={!microphoneReady}
                >
                  Record test clip
                </Button>
              ) : null}
              {recordingState === "recording" ? (
                <Button type="button" variant="secondary" size="sm" disabled>
                  Recording...
                </Button>
              ) : null}
              {recordingState === "recorded" ? (
                <>
                  <Button type="button" variant="secondary" size="sm" onClick={handlePlay}>
                    Play recording
                  </Button>
                  <Button type="button" variant="ghost" size="sm" onClick={handleRecordAgain}>
                    Record again
                  </Button>
                </>
              ) : null}
              {recordingState === "playing" ? (
                <Button type="button" variant="secondary" size="sm" disabled>
                  Playing...
                </Button>
              ) : null}
            </div>
          </div>

          <div className="mt-6 flex flex-col items-center gap-2">
            <Button
              type="button"
              size="lg"
              className="w-full"
              disabled={!allPassed || isSubmitting}
              onClick={() => void handleContinue()}
            >
              {isSubmitting ? "Setting up..." : "Continue to Interview"}
            </Button>
            {!allPassed && !isSubmitting ? (
              <p className="text-xs text-muted">Complete all checks above to continue.</p>
            ) : null}
          </div>
        </Card>
      </Container>
    </section>
  );
}
