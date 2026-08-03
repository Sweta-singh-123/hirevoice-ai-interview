"use client";

import { useState } from "react";
import { LoginForm } from "./LoginForm";

interface LoginPageProps {
  organizationId: string;
}

export function LoginPage({ organizationId }: LoginPageProps) {
  const [loggedIn, setLoggedIn] = useState(false);

  if (loggedIn) {
    window.location.href = "/candidate/dashboard";
    return <div>Redirecting...</div>;
  }

  return <LoginForm organizationId={organizationId} onSuccess={() => setLoggedIn(true)} />;
}
