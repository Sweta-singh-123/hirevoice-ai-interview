"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Badge } from "@/components/ui/Badge";
import type { BadgeVariant } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Container } from "@/components/ui/Container";
import type { InterviewSessionContext } from "@/lib/interview-session";

type CheckId = "microphone" | "speaker" | "camera" | "internet" | "browser";
type CheckStatus = "pending" | "checking" | "passed" | "permission-denied";

const checkLabels: Record<CheckId, string> = {
  microphone: "Microphone",
  speaker: "Speaker",
  camera: "Camera",
  internet: "Internet connection",
  browser: "Browser compatibility",
};

const statusBadge: Record<CheckStatus, { variant: BadgeVariant; label: string }> = {
  pending: { variant: "neutral", label: "Pending" },
  checking: { variant: "neutral", label: "Checking..." },
  passed: { variant: "success", label: "Passed" },
  "permission-denied": { variant: "warning", label: "Permission denied" },
};

const initialStatuses: Record<CheckId, CheckStatus> = {
  microphone: "pending",
  speaker: "pending",
  camera: "pending",
  internet: "pending",
  browser: "pending",
};

type RecordingState = "idle" | "recording" | "recorded" | "playing";

type SystemCheckClientProps = {
  context: InterviewSessionContext;
};

export function SystemCheckClient({ context }: SystemCheckClientProps) {
  const router = useRouter();
  const [statuses, setStatuses] = useState<Record<CheckId, CheckStatus>>(initialStatuses);
  const [recordingState, setRecordingState] = useState<RecordingState>("idle");
  const [recordingProgress, setRecordingProgress] = useState(0);

  useEffect(() => {
    const timers: ReturnType<typeof setTimeout>[] = [];
    const schedule = (delay: number, update: () => void) => {
      timers.push(setTimeout(update, delay));
    };

    schedule(200, () => setStatuses((s) => ({ ...s, microphone: "checking" })));
    schedule(800, () => setStatuses((s) => ({ ...s, microphone: "passed", speaker: "checking" })));
    schedule(1400, () => setStatuses((s) => ({ ...s, speaker: "passed", internet: "checking" })));
    schedule(2000, () => setStatuses((s) => ({ ...s, internet: "passed", browser: "checking" })));
    schedule(2600, () => setStatuses((s) => ({ ...s, browser: "passed", camera: "checking" })));
    schedule(3200, () => setStatuses((s) => ({ ...s, camera: "permission-denied" })));

    return () => timers.forEach(clearTimeout);
  }, []);

  const handleGrantCamera = () => {
    setStatuses((s) => ({ ...s, camera: "checking" }));
    setTimeout(() => setStatuses((s) => ({ ...s, camera: "passed" })), 800);
  };

  const progressTimer = useRef<ReturnType<typeof setInterval> | null>(null);

  const runProgress = (onDone: () => void) => {
    setRecordingProgress(0);
    if (progressTimer.current) clearInterval(progressTimer.current);
    progressTimer.current = setInterval(() => {
      setRecordingProgress((p) => {
        if (p >= 100) {
          if (progressTimer.current) clearInterval(progressTimer.current);
          onDone();
          return 100;
        }
        return p + 100 / 15;
      });
    }, 200);
  };

  useEffect(() => {
    return () => {
      if (progressTimer.current) clearInterval(progressTimer.current);
    };
  }, []);

  const handleRecord = () => {
    setRecordingState("recording");
    runProgress(() => setRecordingState("recorded"));
  };

  const handlePlay = () => {
    setRecordingState("playing");
    runProgress(() => setRecordingState("recorded"));
  };

  const handleRecordAgain = () => {
    setRecordingState("idle");
    setRecordingProgress(0);
  };

  const allPassed = (Object.keys(checkLabels) as CheckId[]).every(
    (id) => statuses[id] === "passed",
  );

  const handleContinue = () => {
    if (!allPassed) return;
    router.push(`/interview/session?uid=${encodeURIComponent(context.uid)}`);
  };

  return (
    <section className="flex flex-1 items-center justify-center bg-surface-muted py-16">
      <Container className="flex justify-center">
        <Card className="w-full max-w-2xl bg-white hover:shadow-sm">
          <div className="mb-6 text-center">
            <h1 className="text-2xl font-semibold tracking-tight text-foreground">
              System check
            </h1>
            <p className="mt-2 text-sm text-muted">
              We&apos;re checking your setup so your interview runs smoothly.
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
                    {id === "camera" && status === "permission-denied" ? (
                      <Button variant="secondary" size="sm" onClick={handleGrantCamera}>
                        Allow camera access
                      </Button>
                    ) : null}
                  </div>
                </div>
              );
            })}
          </div>

          <div className="mt-4 flex flex-wrap gap-3">
            <Badge variant={statuses.microphone === "passed" ? "success" : "neutral"}>
              Microphone permission: {statuses.microphone === "passed" ? "Granted" : "Pending"}
            </Badge>
            <Badge
              variant={
                statuses.camera === "passed"
                  ? "success"
                  : statuses.camera === "permission-denied"
                    ? "warning"
                    : "neutral"
              }
            >
              Camera permission:{" "}
              {statuses.camera === "passed"
                ? "Granted"
                : statuses.camera === "permission-denied"
                  ? "Not granted"
                  : "Pending"}
            </Badge>
          </div>

          <div className="mt-6 rounded-lg border border-border p-4">
            <h2 className="text-sm font-semibold text-foreground">Test your audio</h2>
            <p className="mt-1 text-sm text-muted">
              Record a short clip and play it back to confirm your microphone and speakers work.
            </p>

            {recordingState !== "idle" ? (
              <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-surface-muted">
                <div
                  className="h-full rounded-full bg-brand-500 transition-all duration-200"
                  style={{ width: `${recordingProgress}%` }}
                />
              </div>
            ) : null}

            <div className="mt-4 flex flex-wrap gap-3">
              {recordingState === "idle" ? (
                <Button type="button" variant="secondary" size="sm" onClick={handleRecord}>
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
              disabled={!allPassed}
              onClick={handleContinue}
            >
              Continue to Interview
            </Button>
            {!allPassed ? (
              <p className="text-xs text-muted">Complete all checks above to continue.</p>
            ) : null}
          </div>
        </Card>
      </Container>
    </section>
  );
}
