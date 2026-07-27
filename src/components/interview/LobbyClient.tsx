"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Container } from "@/components/ui/Container";
import { FormStatusBanner } from "@/components/dashboard/FormStatusBanner";
import { mockInterviewQuestions, type InterviewSessionContext } from "@/lib/interview-session";
import { submitCandidateConsent } from "@/server/actions/candidate-verification";
import { startInterviewSession } from "@/server/actions/interview-session";

const instructions = [
  "You'll be asked questions one at a time by our AI interviewer.",
  "Take a moment to think before answering — there's no rush.",
  "You can request clarification at any point during the interview.",
  "Speak clearly and stay in frame once your interview begins.",
];

type LobbyClientProps = {
  context: InterviewSessionContext;
  interviewId?: string;
  dbConfigured: boolean;
};

export function LobbyClient({ context, interviewId, dbConfigured }: LobbyClientProps) {
  const router = useRouter();
  const [consentGiven, setConsentGiven] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleStart = async () => {
    if (!consentGiven) return;

    if (dbConfigured && interviewId) {
      setIsSubmitting(true);
      try {
        // Record consent
        const [recording, privacy] = await Promise.all([
          submitCandidateConsent(interviewId, "RECORDING"),
          submitCandidateConsent(interviewId, "PRIVACY_NOTICE"),
        ]);

        if (!recording.ok || !privacy.ok) {
          setError(!recording.ok ? recording.error : !privacy.ok ? privacy.error : "Something went wrong.");
          setIsSubmitting(false);
          return;
        }

        // Start interview session
        const sessionResult = await startInterviewSession(interviewId);
        if (!sessionResult.ok) {
          setError(sessionResult.error);
          setIsSubmitting(false);
          return;
        }

        setIsSubmitting(false);
      } catch (err) {
        console.error("Error starting interview:", err);
        setError("An unexpected error occurred. Please try again.");
        setIsSubmitting(false);
        return;
      }
    }

    router.push(`/interview/session?uid=${encodeURIComponent(context.uid)}`);
  };

  return (
    <section className="flex flex-1 items-center justify-center bg-surface-muted py-16">
      <Container className="flex justify-center">
        <Card className="w-full max-w-2xl bg-white hover:shadow-sm">
          <div className="mb-6 text-center">
            <h1 className="text-2xl font-semibold tracking-tight text-foreground">
              Welcome, {context.candidateName}
            </h1>
            <p className="mt-2 text-sm text-muted">
              You&apos;re about to begin your interview for {context.jobTitle}.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-4 rounded-lg border border-border bg-surface-muted p-4 sm:grid-cols-3">
            <div>
              <p className="text-xs font-medium uppercase tracking-wide text-muted">Interview UID</p>
              <p className="mt-1 font-mono text-sm font-semibold text-foreground">{context.uid}</p>
            </div>
            <div>
              <p className="text-xs font-medium uppercase tracking-wide text-muted">Duration</p>
              <p className="mt-1 text-sm font-semibold text-foreground">
                ~{context.durationMinutes} minutes
              </p>
            </div>
            <div>
              <p className="text-xs font-medium uppercase tracking-wide text-muted">Language</p>
              <p className="mt-1 text-sm font-semibold text-foreground">{context.language}</p>
            </div>
            <div>
              <p className="text-xs font-medium uppercase tracking-wide text-muted">Questions</p>
              <p className="mt-1 text-sm font-semibold text-foreground">
                {mockInterviewQuestions.length}
              </p>
            </div>
            <div className="col-span-2 sm:col-span-2">
              <p className="text-xs font-medium uppercase tracking-wide text-muted">Role</p>
              <p className="mt-1 text-sm font-semibold text-foreground">{context.jobTitle}</p>
            </div>
          </div>

          <div className="mt-6">
            <h2 className="text-sm font-semibold text-foreground">Before you start</h2>
            <ul className="mt-3 flex flex-col gap-3">
              {instructions.map((instruction) => (
                <li key={instruction} className="flex items-start gap-3">
                  <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-brand-50 text-xs font-semibold text-brand-600">
                    ✓
                  </span>
                  <span className="text-sm text-muted">{instruction}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="mt-6 flex flex-col gap-3 rounded-lg border border-border p-4">
            <p className="text-sm text-foreground">
              <span className="font-semibold">Recording notice:</span> this session will be
              recorded for evaluation purposes by the hiring team.
            </p>
            <p className="text-sm text-muted">
              Your details are used only to verify access to this interview.
            </p>
          </div>

          <label className="mt-6 flex items-start gap-3 text-sm text-foreground">
            <input
              type="checkbox"
              checked={consentGiven}
              onChange={(event) => setConsentGiven(event.target.checked)}
              className="mt-0.5 h-4 w-4 rounded border-border text-brand-500 focus:ring-brand-500/30"
            />
            I understand this session will be recorded and agree to proceed.
          </label>

          {error ? (
            <div className="mt-4">
              <FormStatusBanner variant="error" message={error} />
            </div>
          ) : null}

          <div className="mt-6 flex flex-col items-center gap-3">
            <Button
              type="button"
              size="lg"
              className="w-full"
              disabled={!consentGiven || isSubmitting}
              onClick={() => void handleStart()}
            >
              {isSubmitting ? "Saving consent..." : "Start System Check"}
            </Button>
            <a
              href="mailto:accommodations@enfec.example"
              className="text-sm font-medium text-brand-600 hover:underline"
            >
              Need an accommodation? Contact us
            </a>
          </div>
        </Card>
      </Container>
    </section>
  );
}
