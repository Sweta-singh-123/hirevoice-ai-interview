"use client";

import { useState, useEffect } from "react";
import { LoginForm } from "./LoginForm";

interface LoginPageProps {
  organizationId: string;
}

export function LoginPage({ organizationId }: LoginPageProps) {
  const [challengeId, setChallengeId] = useState<string | null>(null);

  useEffect(() => {
    if (challengeId) {
      window.location.href = `/candidate/verify?challenge=${challengeId}`;
    }
  }, [challengeId]);

  if (challengeId) {
    return <div>Redirecting...</div>;
  }

  return (
    <LoginForm
      organizationId={organizationId}
      onSuccess={(id) => setChallengeId(id)}
    />
  );
}
