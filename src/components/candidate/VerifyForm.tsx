"use client";

import { useState, useEffect } from "react";
import { verifyLogin, requestLogin } from "@/server/actions/candidate-auth";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Label } from "@/components/ui/Label";
import { FormStatusBanner } from "@/components/dashboard/FormStatusBanner";

interface VerifyFormProps {
  challengeId: string;
  email: string;
  organizationId: string;
  onSuccess: () => void;
}

export function VerifyForm({
  challengeId,
  email,
  organizationId,
  onSuccess,
}: VerifyFormProps) {
  const [code, setCode] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [resendCountdown, setResendCountdown] = useState(0);
  const [isResending, setIsResending] = useState(false);

  useEffect(() => {
    if (resendCountdown <= 0) return;
    const timer = setTimeout(() => setResendCountdown(resendCountdown - 1), 1000);
    return () => clearTimeout(timer);
  }, [resendCountdown]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setError(null);

    try {
      const result = await verifyLogin(challengeId, code, organizationId);

      if (!result.ok) {
        setError(result.error);
        return;
      }

      onSuccess();
    } catch {
      setError("An unexpected error occurred. Please try again.");
    } finally {
      setIsLoading(false);
    }
  };

  const handleResend = async () => {
    setIsResending(true);
    setError(null);

    try {
      const result = await requestLogin(email, organizationId);
      if (result.ok) {
        setResendCountdown(60);
        setCode("");
      } else {
        setError(result.error);
      }
    } catch {
      setError("Failed to resend code. Please try again.");
    } finally {
      setIsResending(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {error && <FormStatusBanner variant="error" message={error} />}

      <div className="space-y-2">
        <Label htmlFor="code">Verification code</Label>
        <Input
          id="code"
          type="text"
          placeholder="000000"
          value={code}
          onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
          required
          disabled={isLoading}
          maxLength={6}
          inputMode="numeric"
          autoComplete="one-time-code"
          className="text-center text-2xl tracking-widest font-mono"
        />
        <p className="text-xs text-muted">
          Check your email for the 6-digit code. It expires in 10 minutes.
        </p>
      </div>

      <Button
        type="submit"
        disabled={isLoading || code.length !== 6}
        className="w-full"
      >
        {isLoading ? "Verifying..." : "Verify code"}
      </Button>

      <Button
        type="button"
        variant="secondary"
        disabled={isResending || resendCountdown > 0}
        onClick={handleResend}
        className="w-full"
      >
        {resendCountdown > 0
          ? `Resend code in ${resendCountdown}s`
          : "Didn't receive code? Resend"}
      </Button>
    </form>
  );
}
