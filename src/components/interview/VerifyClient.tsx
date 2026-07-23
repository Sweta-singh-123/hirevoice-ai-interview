"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Container } from "@/components/ui/Container";
import { FormStatusBanner } from "@/components/dashboard/FormStatusBanner";
import { OtpInput } from "@/components/interview/OtpInput";
import type { InterviewSessionContext } from "@/lib/interview-session";
import { resendCandidateOtp, verifyCandidateOtp } from "@/server/actions/candidate-verification";

const RESEND_SECONDS = 30;
const INVALID_DEMO_CODE = "000000";

type VerifyClientProps = {
  context: InterviewSessionContext;
  challengeId?: string;
  dbConfigured: boolean;
};

export function VerifyClient({ context, challengeId: initialChallengeId, dbConfigured }: VerifyClientProps) {
  const router = useRouter();
  const [challengeId, setChallengeId] = useState(initialChallengeId);
  const [digits, setDigits] = useState<string[]>(Array(6).fill(""));
  const [status, setStatus] = useState<"idle" | "verifying" | "success" | "error">("idle");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [secondsLeft, setSecondsLeft] = useState(RESEND_SECONDS);
  const [resendMessage, setResendMessage] = useState<string | null>(null);

  const isRealFlow = dbConfigured && Boolean(challengeId);

  useEffect(() => {
    if (secondsLeft <= 0) return;
    const timer = setTimeout(() => setSecondsLeft((s) => s - 1), 1000);
    return () => clearTimeout(timer);
  }, [secondsLeft]);

  useEffect(() => {
    if (status !== "success") return;
    const timer = setTimeout(() => {
      router.push(`/interview/lobby?uid=${encodeURIComponent(context.uid)}`);
    }, 900);
    return () => clearTimeout(timer);
  }, [status, router, context.uid]);

  const code = digits.join("");

  const handleVerify = async () => {
    setResendMessage(null);
    if (code.length < 6) {
      setStatus("error");
      setErrorMessage("Enter all 6 digits of your verification code.");
      return;
    }

    setStatus("verifying");

    if (isRealFlow && challengeId) {
      const result = await verifyCandidateOtp(context.uid, challengeId, code);
      if (!result.ok) {
        setStatus("error");
        setErrorMessage(result.error);
        return;
      }
      setStatus("success");
      return;
    }

    // Mock-only fallback (no database configured): any 6-digit code
    // succeeds except the reserved demo "invalid code" value.
    await new Promise((resolve) => setTimeout(resolve, 700));
    if (code === INVALID_DEMO_CODE) {
      setStatus("error");
      setErrorMessage("That code isn't valid. Please check your code and try again.");
      return;
    }
    setStatus("success");
  };

  const handleResend = async () => {
    setSecondsLeft(RESEND_SECONDS);
    setDigits(Array(6).fill(""));
    setStatus("idle");
    setErrorMessage(null);

    if (isRealFlow && challengeId) {
      const result = await resendCandidateOtp(context.uid, challengeId);
      if (result.ok) {
        setChallengeId(result.data.challengeId);
        setResendMessage("A new code has been sent.");
      } else {
        setErrorMessage(result.error);
      }
      return;
    }

    setResendMessage("A new code has been sent.");
  };

  return (
    <section className="flex flex-1 items-center justify-center bg-surface-muted py-16">
      <Container className="flex justify-center">
        <Card className="w-full max-w-md bg-white hover:shadow-sm">
          <div className="mb-6 text-center">
            <h1 className="text-2xl font-semibold tracking-tight text-foreground">
              Verify your identity
            </h1>
            <p className="mt-2 text-sm text-muted">
              We sent a 6-digit code to{" "}
              <span className="font-medium text-foreground">{context.maskedEmail}</span>
            </p>
          </div>

          {status === "error" && errorMessage ? (
            <div className="mb-4">
              <FormStatusBanner variant="error" message={errorMessage} />
            </div>
          ) : null}

          {status === "success" ? (
            <div className="mb-4">
              <FormStatusBanner
                variant="success"
                message="Verified successfully. Taking you to your interview lobby..."
              />
            </div>
          ) : null}

          {resendMessage && status !== "success" ? (
            <div className="mb-4">
              <FormStatusBanner variant="success" message={resendMessage} />
            </div>
          ) : null}

          <OtpInput
            value={digits}
            onChange={(next) => {
              setDigits(next);
              if (status === "error") setStatus("idle");
            }}
            error={status === "error"}
            disabled={status === "verifying" || status === "success"}
          />

          <Button
            type="button"
            size="lg"
            className="mt-6 w-full"
            disabled={status === "verifying" || status === "success"}
            onClick={() => void handleVerify()}
          >
            {status === "verifying" ? "Verifying..." : "Verify code"}
          </Button>

          <div className="mt-5 flex flex-col items-center gap-3 text-sm">
            {secondsLeft > 0 ? (
              <span className="text-muted">
                Resend code in{" "}
                <span className="font-medium text-foreground">0:{secondsLeft.toString().padStart(2, "0")}</span>
              </span>
            ) : (
              <button
                type="button"
                onClick={() => void handleResend()}
                className="font-medium text-brand-600 hover:underline"
              >
                Resend code
              </button>
            )}

            <Link
              href="/interview/access"
              className="font-medium text-foreground/70 hover:text-foreground hover:underline"
            >
              Change details
            </Link>
          </div>

          <p className="mt-6 text-center text-xs leading-relaxed text-muted">
            Your details are used only to verify access to this interview.
          </p>
        </Card>
      </Container>
    </section>
  );
}
