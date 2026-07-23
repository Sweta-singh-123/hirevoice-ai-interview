"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { signIn } from "next-auth/react";
import { Button } from "@/components/ui/Button";
import { FieldError } from "@/components/ui/FieldError";
import { Input } from "@/components/ui/Input";
import { Label } from "@/components/ui/Label";
import { FormStatusBanner } from "@/components/dashboard/FormStatusBanner";
import { useMockSubmit } from "@/lib/useMockSubmit";
import { siteConfig } from "@/config/site";

type FormErrors = {
  email?: string;
  password?: string;
};

type SubmitStatus = "idle" | "submitting" | "success";

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

type StaffLoginFormProps = {
  dbConfigured: boolean;
};

export function StaffLoginForm({ dbConfigured }: StaffLoginFormProps) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [remember, setRemember] = useState(false);
  const [errors, setErrors] = useState<FormErrors>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [status, setStatus] = useState<SubmitStatus>("idle");
  const mockSubmit = useMockSubmit();

  const validate = (): FormErrors => {
    const nextErrors: FormErrors = {};
    if (!email.trim()) {
      nextErrors.email = "Work email is required.";
    } else if (!emailPattern.test(email.trim())) {
      nextErrors.email = "Enter a valid email address.";
    }
    if (!password) nextErrors.password = "Password is required.";
    return nextErrors;
  };

  const handleSubmit = async () => {
    const nextErrors = validate();
    setErrors(nextErrors);
    setServerError(null);
    if (Object.keys(nextErrors).length > 0) return;

    if (!dbConfigured) {
      // No database configured — this is the only path allowed to keep the
      // old mock-only behavior, and only because a real sign-in is
      // impossible without a database in the first place.
      void mockSubmit.submit();
      return;
    }

    setStatus("submitting");

    const result = await signIn("credentials", {
      email: email.trim(),
      password,
      redirect: false,
    });

    if (result?.error) {
      setStatus("idle");
      setServerError("Incorrect email or password. Please try again.");
      return;
    }

    setStatus("success");
    router.push(siteConfig.dashboardHref);
    router.refresh();
  };

  const isSubmitting = dbConfigured ? status === "submitting" : mockSubmit.status === "submitting";
  const isSuccess = dbConfigured ? status === "success" : mockSubmit.status === "success";

  if (isSuccess && !dbConfigured) {
    return (
      <FormStatusBanner
        variant="success"
        message="Signed in successfully. This is a UI-only mock — no account has actually been authenticated."
      />
    );
  }

  return (
    <form className="flex flex-col gap-4" noValidate>
      {serverError ? <FormStatusBanner variant="error" message={serverError} /> : null}
      {Object.keys(errors).length > 0 ? (
        <FormStatusBanner variant="error" message="Please fix the highlighted fields before continuing." />
      ) : null}

      <div>
        <Label htmlFor="email">Work email</Label>
        <Input
          id="email"
          name="email"
          type="email"
          autoComplete="email"
          placeholder="you@company.com"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          error={Boolean(errors.email)}
        />
        {errors.email ? <FieldError>{errors.email}</FieldError> : null}
      </div>

      <div>
        <Label htmlFor="password">Password</Label>
        <Input
          id="password"
          name="password"
          type="password"
          autoComplete="current-password"
          placeholder="••••••••"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          error={Boolean(errors.password)}
        />
        {errors.password ? <FieldError>{errors.password}</FieldError> : null}
      </div>

      <div className="flex items-center justify-between text-sm">
        <label className="flex items-center gap-2 text-muted">
          <input
            type="checkbox"
            checked={remember}
            onChange={(event) => setRemember(event.target.checked)}
            className="h-4 w-4 rounded border-border text-brand-500 focus:ring-brand-500/30"
          />
          Remember me
        </label>
        <Link href="#" className="font-medium text-brand-600 hover:underline">
          Forgot password?
        </Link>
      </div>

      <Button
        type="button"
        size="lg"
        className="mt-2 w-full"
        disabled={isSubmitting}
        onClick={() => void handleSubmit()}
      >
        {isSubmitting ? "Signing in..." : "Sign in"}
      </Button>

      <p className="mt-2 text-center text-sm text-muted">
        Interviewing as a candidate?{" "}
        <Link
          href={siteConfig.candidateAccessHref}
          className="font-medium text-brand-600 hover:underline"
        >
          Go to candidate access
        </Link>
      </p>
    </form>
  );
}
