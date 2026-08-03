"use client";

import { useEffect, useRef, useState } from "react";
import type { ChangeEvent } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { FieldError } from "@/components/ui/FieldError";
import { Input } from "@/components/ui/Input";
import { Label } from "@/components/ui/Label";
import { Select } from "@/components/ui/Select";
import { Textarea } from "@/components/ui/Textarea";
import { FormStatusBanner } from "@/components/dashboard/FormStatusBanner";
import { candidateSources } from "@/lib/mock-data";
import type { Job } from "@/lib/mock-data";
import { addCandidate } from "@/server/actions/candidates";
import { siteConfig } from "@/config/site";

type FormState = {
  fullName: string;
  email: string;
  phone: string;
  location: string;
  appliedJob: string;
  experience: string;
  skills: string;
  source: string;
  notes: string;
  password: string;
};

const initialState: FormState = {
  fullName: "",
  email: "",
  phone: "",
  location: "",
  appliedJob: "",
  experience: "",
  skills: "",
  source: "",
  notes: "",
  password: "",
};

function generateReadablePassword(): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789";
  let result = "";
  for (let i = 0; i < 10; i += 1) {
    result += chars[Math.floor(Math.random() * chars.length)];
  }
  return result;
}

type FormErrors = Partial<Record<keyof FormState, string>>;

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

type SubmitStatus = "idle" | "submitting" | "success";

type AddCandidateFormProps = {
  jobs: Job[];
};

export function AddCandidateForm({ jobs }: AddCandidateFormProps) {
  const router = useRouter();
  const [form, setForm] = useState<FormState>(initialState);
  const [errors, setErrors] = useState<FormErrors>({});
  const [resumeFile, setResumeFile] = useState<File | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [status, setStatus] = useState<SubmitStatus>("idle");
  const [dbNotice, setDbNotice] = useState<string | null>(null);
  const [serverError, setServerError] = useState<string | null>(null);
  const [portalPassword, setPortalPassword] = useState<string | null>(null);

  const updateField = (field: keyof FormState, value: string) => {
    setForm((prev) => ({ ...prev, [field]: value }));
  };

  useEffect(() => {
    if (status !== "success" || dbNotice || portalPassword) return;
    const timer = setTimeout(() => {
      router.push(siteConfig.candidatesHref);
      router.refresh();
    }, 1200);
    return () => clearTimeout(timer);
  }, [status, dbNotice, portalPassword, router]);

  const handleFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    setResumeFile(event.target.files?.[0] ?? null);
  };

  const removeFile = () => {
    setResumeFile(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const validate = (): FormErrors => {
    const nextErrors: FormErrors = {};
    if (!form.fullName.trim()) nextErrors.fullName = "Full name is required.";
    if (!form.email.trim()) {
      nextErrors.email = "Email is required.";
    } else if (!emailPattern.test(form.email.trim())) {
      nextErrors.email = "Enter a valid email address.";
    }
    if (!form.appliedJob) nextErrors.appliedJob = "Select the job this candidate applied to.";
    return nextErrors;
  };

  const handleSubmit = async () => {
    const nextErrors = validate();
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    setStatus("submitting");
    setDbNotice(null);
    setServerError(null);

    const result = await addCandidate({
      fullName: form.fullName,
      email: form.email,
      phone: form.phone || undefined,
      location: form.location || undefined,
      jobId: form.appliedJob,
      experienceSummary: form.experience || undefined,
      skills: form.skills
        .split(",")
        .map((skill) => skill.trim())
        .filter(Boolean),
      source: form.source || undefined,
      notes: form.notes || undefined,
      password: form.password.trim() || undefined,
    });

    if (result.ok) {
      setPortalPassword(result.data.portalPassword);
      setStatus("success");
      return;
    }

    if (result.code === "DB_NOT_CONFIGURED") {
      setDbNotice("Database not configured — running in mock-only mode.");
      setStatus("success");
      return;
    }

    setStatus("idle");
    setServerError(result.error);
  };

  if (status === "success") {
    return (
      <Card className="">
        {dbNotice ? (
          <div className="mb-4">
            <FormStatusBanner variant="error" message={dbNotice} />
          </div>
        ) : null}
        <FormStatusBanner
          variant="success"
          message={`${form.fullName} has been added as a candidate${dbNotice ? " (mock data — not saved to a server)" : ""}.`}
        />
        {portalPassword ? (
          <div className="mt-4 rounded-lg border border-border bg-surface-muted p-4">
            <p className="text-sm font-medium text-foreground">Portal login</p>
            <p className="mt-1 text-xs text-muted">
              {`Share these with ${form.fullName} directly — the password won't be shown again.`}
            </p>
            <div className="mt-3 flex flex-col gap-2 text-sm">
              <div className="flex items-center justify-between gap-2 rounded border border-border bg-surface px-3 py-2">
                <span className="text-muted">Email</span>
                <span className="font-mono text-foreground">{form.email}</span>
              </div>
              <div className="flex items-center justify-between gap-2 rounded border border-border bg-surface px-3 py-2">
                <span className="text-muted">Password</span>
                <span className="font-mono text-foreground">{portalPassword}</span>
              </div>
            </div>
            <div className="mt-4 flex justify-end">
              <Button
                type="button"
                variant="primary"
                size="sm"
                onClick={() => {
                  router.push(siteConfig.candidatesHref);
                  router.refresh();
                }}
              >
                Done
              </Button>
            </div>
          </div>
        ) : null}
      </Card>
    );
  }

  return (
    <form className="flex flex-col gap-6" noValidate>
      {serverError ? <FormStatusBanner variant="error" message={serverError} /> : null}
      {Object.keys(errors).length > 0 ? (
        <FormStatusBanner variant="error" message="Please fix the highlighted fields before continuing." />
      ) : null}

      <Card className="">
        <h2 className="mb-4 text-sm font-semibold text-foreground">Contact details</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <Label htmlFor="fullName">Full name</Label>
            <Input
              id="fullName"
              value={form.fullName}
              onChange={(event) => updateField("fullName", event.target.value)}
              placeholder="Jane Doe"
              error={Boolean(errors.fullName)}
            />
            {errors.fullName ? <FieldError>{errors.fullName}</FieldError> : null}
          </div>

          <div>
            <Label htmlFor="email">Email</Label>
            <Input
              id="email"
              type="email"
              value={form.email}
              onChange={(event) => updateField("email", event.target.value)}
              placeholder="jane@example.com"
              error={Boolean(errors.email)}
            />
            {errors.email ? <FieldError>{errors.email}</FieldError> : null}
          </div>

          <div>
            <Label htmlFor="phone">Phone</Label>
            <Input
              id="phone"
              type="tel"
              value={form.phone}
              onChange={(event) => updateField("phone", event.target.value)}
              placeholder="+1 555 123 4567"
            />
          </div>

          <div>
            <Label htmlFor="location">Location</Label>
            <Input
              id="location"
              value={form.location}
              onChange={(event) => updateField("location", event.target.value)}
              placeholder="City, Country"
            />
          </div>
        </div>
      </Card>

      <Card className="">
        <h2 className="mb-4 text-sm font-semibold text-foreground">Application details</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <Label htmlFor="appliedJob">Applied job</Label>
            <Select
              id="appliedJob"
              value={form.appliedJob}
              onChange={(event) => updateField("appliedJob", event.target.value)}
              error={Boolean(errors.appliedJob)}
            >
              <option value="">Select job</option>
              {jobs.map((job) => (
                <option key={job.id} value={job.id}>
                  {job.title}
                </option>
              ))}
            </Select>
            {errors.appliedJob ? <FieldError>{errors.appliedJob}</FieldError> : null}
          </div>

          <div>
            <Label htmlFor="experience">Experience</Label>
            <Input
              id="experience"
              value={form.experience}
              onChange={(event) => updateField("experience", event.target.value)}
              placeholder="e.g. 5 yrs"
            />
          </div>

          <div className="sm:col-span-2">
            <Label htmlFor="skills">Skills</Label>
            <Input
              id="skills"
              value={form.skills}
              onChange={(event) => updateField("skills", event.target.value)}
              placeholder="e.g. React, Node.js, SQL"
            />
          </div>

          <div>
            <Label htmlFor="source">Source</Label>
            <Select
              id="source"
              value={form.source}
              onChange={(event) => updateField("source", event.target.value)}
            >
              <option value="">Select source</option>
              {candidateSources.map((option) => (
                <option key={option} value={option}>
                  {option}
                </option>
              ))}
            </Select>
          </div>

          <div className="sm:col-span-2">
            <Label htmlFor="password">Portal password</Label>
            <div className="flex gap-2">
              <Input
                id="password"
                value={form.password}
                onChange={(event) => updateField("password", event.target.value)}
                placeholder="Leave blank to auto-generate"
              />
              <Button
                type="button"
                variant="secondary"
                size="md"
                onClick={() => updateField("password", generateReadablePassword())}
              >
                Generate
              </Button>
            </div>
            <p className="mt-1 text-xs text-muted">
              This is how the candidate logs into their interview portal — no email required. You&apos;ll see it once after saving so you can share it with them directly.
            </p>
          </div>
        </div>
      </Card>

      <Card className="">
        <h2 className="mb-4 text-sm font-semibold text-foreground">Resume</h2>
        <label
          htmlFor="resume"
          className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-lg border border-dashed border-border bg-surface-muted px-6 py-10 text-center transition-colors duration-200 hover:border-brand-300"
        >
          <span className="text-sm font-medium text-foreground">
            {resumeFile ? resumeFile.name : "Click to upload a resume"}
          </span>
          <span className="text-xs text-muted">PDF or Word document, up to 10MB</span>
        </label>
        <input
          ref={fileInputRef}
          id="resume"
          type="file"
          accept=".pdf,.doc,.docx"
          onChange={handleFileChange}
          className="sr-only"
        />
        {resumeFile ? (
          <div className="mt-3 flex items-center justify-between rounded-lg border border-border px-4 py-2 text-sm">
            <span className="truncate text-foreground">{resumeFile.name}</span>
            <button
              type="button"
              onClick={removeFile}
              className="font-medium text-brand-600 hover:underline"
            >
              Remove
            </button>
          </div>
        ) : null}

        <div className="mt-4">
          <Label htmlFor="notes">Notes</Label>
          <Textarea
            id="notes"
            rows={4}
            value={form.notes}
            onChange={(event) => updateField("notes", event.target.value)}
            placeholder="Any context worth sharing with the hiring team."
          />
        </div>
      </Card>

      <div className="flex justify-end">
        <Button
          type="button"
          variant="primary"
          size="lg"
          disabled={status === "submitting"}
          onClick={() => void handleSubmit()}
        >
          {status === "submitting" ? "Saving..." : "Save Candidate"}
        </Button>
      </div>
    </form>
  );
}
