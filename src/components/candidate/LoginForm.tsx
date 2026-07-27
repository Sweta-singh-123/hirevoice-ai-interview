"use client";

import { useState } from "react";
import { requestLogin } from "@/server/actions/candidate-auth";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Label } from "@/components/ui/Label";
import { FormStatusBanner } from "@/components/dashboard/FormStatusBanner";

interface LoginFormProps {
  organizationId: string;
  onSuccess: (challengeId: string) => void;
}

export function LoginForm({ organizationId, onSuccess }: LoginFormProps) {
  const [email, setEmail] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setError(null);

    try {
      const result = await requestLogin(email, organizationId);

      if (!result.ok) {
        setError(result.error);
        return;
      }

      onSuccess(result.data.challengeId);
    } catch {
      setError("An unexpected error occurred. Please try again.");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {error && <FormStatusBanner variant="error" message={error} />}

      <div className="space-y-2">
        <Label htmlFor="email">Email address</Label>
        <Input
          id="email"
          type="email"
          placeholder="you@example.com"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
          disabled={isLoading}
          autoComplete="email"
        />
        <p className="text-xs text-muted">
          We&apos;ll send a verification code to this email.
        </p>
      </div>

      <Button
        type="submit"
        disabled={isLoading || !email}
        className="w-full"
      >
        {isLoading ? "Sending code..." : "Send verification code"}
      </Button>
    </form>
  );
}
