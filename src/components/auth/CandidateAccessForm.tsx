"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/Button";
import { FieldError } from "@/components/ui/FieldError";
import { Input } from "@/components/ui/Input";
import { Label } from "@/components/ui/Label";
import { FormStatusBanner } from "@/components/dashboard/FormStatusBanner";
import { useMockSubmit } from "@/lib/useMockSubmit";
import { requestCandidateOtp } from "@/server/actions/candidate-verification";

type FormErrors = {
  interviewUid?: string;
  email?: string;
};

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

type CandidateAccessFormProps = {
  dbConfigured: boolean;
};

export function CandidateAccessForm({ dbConfigured }: CandidateAccessFormProps) {
  const router = useRouter();
  const [interviewUid, setInterviewUid] = useState("");
  const [email, setEmail] = useState("");
  const [errors, setErrors] = useState<FormErrors>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const mockSubmit = useMockSubmit();

  const handleSubmit = async () => {
    const nextErrors: FormErrors = {};
    if (!interviewUid.trim()) nextErrors.interviewUid = "Interview UID is required.";
    if (!email.trim()) {
      nextErrors.email = "Email is required.";
    } else if (!emailPattern.test(email.trim())) {
      nextErrors.email = "Enter a valid email address.";
    }

    setErrors(nextErrors);
    setServerError(null);
    if (Object.keys(nextErrors).length > 0) return;

    const uid = interviewUid.trim();

    if (!dbConfigured) {
      // No database configured — only path allowed to keep the old
      // mock-only behavior, since real verification is impossible without one.
      await mockSubmit.submit();
      router.push(`/interview/verify?uid=${encodeURIComponent(uid)}`);
      return;
    }

    setIsSubmitting(true);
    const result = await requestCandidateOtp(uid, email.trim());
    setIsSubmitting(false);

    if (!result.ok) {
      setServerError(result.error);
      return;
    }

    router.push(
      `/interview/verify?uid=${encodeURIComponent(uid)}&challengeId=${encodeURIComponent(result.data.challengeId)}`,
    );
  };

  const submitting = dbConfigured ? isSubmitting : mockSubmit.status === "submitting";

  return (
    <form className="flex flex-col gap-4" noValidate>
      {serverError ? <FormStatusBanner variant="error" message={serverError} /> : null}
      {Object.keys(errors).length > 0 ? (
        <FormStatusBanner variant="error" message="Please fix the highlighted fields before continuing." />
      ) : null}

      <div>
        <Label htmlFor="interviewUid">Interview UID</Label>
        <Input
          id="interviewUid"
          name="interviewUid"
          type="text"
          autoComplete="off"
          placeholder="e.g. ENF-INT-2026-A7K9P2"
          value={interviewUid}
          onChange={(event) => setInterviewUid(event.target.value)}
          error={Boolean(errors.interviewUid)}
        />
        {errors.interviewUid ? <FieldError>{errors.interviewUid}</FieldError> : null}
      </div>

      <div>
        <Label htmlFor="email">Email address</Label>
        <Input
          id="email"
          name="email"
          type="email"
          autoComplete="email"
          placeholder="you@example.com"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          error={Boolean(errors.email)}
        />
        {errors.email ? <FieldError>{errors.email}</FieldError> : null}
      </div>

      <Button
        type="button"
        size="lg"
        className="mt-2 w-full"
        disabled={submitting}
        onClick={() => void handleSubmit()}
      >
        {submitting ? "Verifying..." : "Continue to interview"}
      </Button>
    </form>
  );
}
