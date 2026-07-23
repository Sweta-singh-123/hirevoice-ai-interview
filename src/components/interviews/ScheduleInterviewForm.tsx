"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { FieldError } from "@/components/ui/FieldError";
import { Input } from "@/components/ui/Input";
import { Label } from "@/components/ui/Label";
import { Select } from "@/components/ui/Select";
import { Textarea } from "@/components/ui/Textarea";
import { FormStatusBanner } from "@/components/dashboard/FormStatusBanner";
import { UidPreview } from "@/components/dashboard/UidPreview";
import { generateInterviewUid } from "@/lib/generateInterviewUid";
import { INTERVIEW_TYPE_TO_ENUM } from "@/lib/enum-mappings";
import { interviewTemplates, interviewTypes, languages, timezones } from "@/lib/mock-data";
import type { Candidate, Job } from "@/lib/mock-data";
import { generateUid, scheduleInterview } from "@/server/actions/interviews";
import type { StaffOption } from "@/server/data/staff";
import { siteConfig } from "@/config/site";

const durations = ["30 minutes", "45 minutes", "60 minutes", "90 minutes"];

type FormState = {
  candidate: string;
  job: string;
  interviewType: string;
  template: string;
  interviewer: string;
  date: string;
  time: string;
  timezone: string;
  duration: string;
  language: string;
  expiryDate: string;
  instructions: string;
  recordingEnabled: boolean;
  reminder24h: boolean;
  reminder1h: boolean;
};

const createInitialState = (initialCandidate?: string): FormState => ({
  candidate: initialCandidate ?? "",
  job: "",
  interviewType: "",
  template: "",
  interviewer: "",
  date: "",
  time: "",
  timezone: "",
  duration: "",
  language: "",
  expiryDate: "",
  instructions: "",
  recordingEnabled: true,
  reminder24h: true,
  reminder1h: true,
});

type FormErrors = Partial<Record<keyof FormState, string>>;

type ScheduleInterviewFormProps = {
  initialCandidate?: string;
  candidates: Candidate[];
  jobs: Job[];
  interviewers: StaffOption[];
};

type SubmitStatus = "idle" | "submitting" | "success";

export function ScheduleInterviewForm({
  initialCandidate,
  candidates,
  jobs,
  interviewers,
}: ScheduleInterviewFormProps) {
  const router = useRouter();
  const [form, setForm] = useState<FormState>(() => createInitialState(initialCandidate));
  const [errors, setErrors] = useState<FormErrors>({});
  const [uid, setUid] = useState<string | null>(null);
  const [uidError, setUidError] = useState<string | null>(null);
  const [status, setStatus] = useState<SubmitStatus>("idle");
  const [dbNotice, setDbNotice] = useState<string | null>(null);
  const [serverError, setServerError] = useState<string | null>(null);

  const updateField = <K extends keyof FormState>(field: K, value: FormState[K]) => {
    setForm((prev) => ({ ...prev, [field]: value }));
  };

  useEffect(() => {
    if (status !== "success" || dbNotice) return;
    const timer = setTimeout(() => {
      router.push(siteConfig.interviewsHref);
      router.refresh();
    }, 2000);
    return () => clearTimeout(timer);
  }, [status, dbNotice, router]);

  const candidateName =
    candidates.find((candidate) => candidate.id === form.candidate)?.name ?? form.candidate;

  const handleGenerateUid = () => {
    setUid(generateInterviewUid());
    setUidError(null);
  };

  const validate = (): FormErrors => {
    const nextErrors: FormErrors = {};
    if (!form.candidate) nextErrors.candidate = "Select a candidate.";
    if (!form.job) nextErrors.job = "Select a job.";
    if (!form.interviewType) nextErrors.interviewType = "Select an interview type.";
    if (!form.interviewer) nextErrors.interviewer = "Select a recruiter or interviewer.";
    if (!form.date) nextErrors.date = "Select a date.";
    if (!form.time) nextErrors.time = "Select a time.";
    if (!form.timezone) nextErrors.timezone = "Select a timezone.";
    return nextErrors;
  };

  const handleSchedule = async () => {
    const nextErrors = validate();
    setErrors(nextErrors);

    if (!uid) {
      setUidError("Generate an interview UID before scheduling.");
    } else {
      setUidError(null);
    }

    if (Object.keys(nextErrors).length > 0 || !uid) {
      return;
    }

    setStatus("submitting");
    setDbNotice(null);
    setServerError(null);

    const scheduledAt =
      form.date && form.time ? new Date(`${form.date}T${form.time}`).toISOString() : undefined;

    const scheduleResult = await scheduleInterview({
      candidateId: form.candidate,
      jobId: form.job,
      interviewType: INTERVIEW_TYPE_TO_ENUM[form.interviewType],
      interviewerId: form.interviewer,
      scheduledAt,
      timezone: form.timezone || undefined,
      durationMinutes: Number.parseInt(form.duration, 10) || 45,
      language: form.language || "English",
      expiryDate: form.expiryDate ? new Date(form.expiryDate).toISOString() : undefined,
      instructions: form.instructions || undefined,
      recordingEnabled: form.recordingEnabled,
    });

    if (!scheduleResult.ok) {
      if (scheduleResult.code === "DB_NOT_CONFIGURED") {
        setDbNotice("Database not configured — running in mock-only mode.");
        setStatus("success");
        return;
      }
      setStatus("idle");
      setServerError(scheduleResult.error);
      return;
    }

    // The UID previewed above is client-side only. The real, persisted UID
    // is always generated server-side, only once the interview row exists.
    const uidResult = await generateUid(scheduleResult.data.interviewId);
    if (uidResult.ok) {
      setUid(uidResult.data.uid);
    }

    setStatus("success");
  };

  if (status === "success") {
    return (
      <Card className="bg-white">
        {dbNotice ? (
          <div className="mb-4">
            <FormStatusBanner variant="error" message={dbNotice} />
          </div>
        ) : null}
        <FormStatusBanner
          variant="success"
          message={`Interview ${uid} has been scheduled with ${candidateName} and an invitation would be sent${dbNotice ? " (mock data — no email is actually sent)" : ""}.`}
        />
      </Card>
    );
  }

  return (
    <form className="flex flex-col gap-6" noValidate>
      {serverError ? <FormStatusBanner variant="error" message={serverError} /> : null}
      {Object.keys(errors).length > 0 || uidError ? (
        <FormStatusBanner
          variant="error"
          message={uidError ?? "Please fix the highlighted fields before continuing."}
        />
      ) : null}

      <Card className="bg-white">
        <h2 className="mb-4 text-sm font-semibold text-foreground">Candidate & role</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <Label htmlFor="candidate">Candidate</Label>
            <Select
              id="candidate"
              value={form.candidate}
              onChange={(event) => updateField("candidate", event.target.value)}
              error={Boolean(errors.candidate)}
            >
              <option value="">Select candidate</option>
              {candidates.map((candidate) => (
                <option key={candidate.id} value={candidate.id}>
                  {candidate.name}
                </option>
              ))}
            </Select>
            {errors.candidate ? <FieldError>{errors.candidate}</FieldError> : null}
          </div>

          <div>
            <Label htmlFor="job">Job</Label>
            <Select
              id="job"
              value={form.job}
              onChange={(event) => updateField("job", event.target.value)}
              error={Boolean(errors.job)}
            >
              <option value="">Select job</option>
              {jobs.map((job) => (
                <option key={job.id} value={job.id}>
                  {job.title}
                </option>
              ))}
            </Select>
            {errors.job ? <FieldError>{errors.job}</FieldError> : null}
          </div>

          <div>
            <Label htmlFor="interviewType">Interview type</Label>
            <Select
              id="interviewType"
              value={form.interviewType}
              onChange={(event) => updateField("interviewType", event.target.value)}
              error={Boolean(errors.interviewType)}
            >
              <option value="">Select type</option>
              {interviewTypes.map((type) => (
                <option key={type} value={type}>
                  {type}
                </option>
              ))}
            </Select>
            {errors.interviewType ? <FieldError>{errors.interviewType}</FieldError> : null}
          </div>

          <div>
            <Label htmlFor="template">Interview template</Label>
            <Select
              id="template"
              value={form.template}
              onChange={(event) => updateField("template", event.target.value)}
            >
              <option value="">Select template</option>
              {interviewTemplates.map((template) => (
                <option key={template} value={template}>
                  {template}
                </option>
              ))}
            </Select>
          </div>

          <div>
            <Label htmlFor="interviewer">Recruiter / interviewer</Label>
            <Select
              id="interviewer"
              value={form.interviewer}
              onChange={(event) => updateField("interviewer", event.target.value)}
              error={Boolean(errors.interviewer)}
            >
              <option value="">Select recruiter or interviewer</option>
              {interviewers.map((interviewer) => (
                <option key={interviewer.id} value={interviewer.id}>
                  {interviewer.name}
                </option>
              ))}
            </Select>
            {errors.interviewer ? <FieldError>{errors.interviewer}</FieldError> : null}
          </div>
        </div>
      </Card>

      <Card className="bg-white">
        <h2 className="mb-4 text-sm font-semibold text-foreground">Scheduling</h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <div>
            <Label htmlFor="date">Date</Label>
            <Input
              id="date"
              type="date"
              value={form.date}
              onChange={(event) => updateField("date", event.target.value)}
              error={Boolean(errors.date)}
            />
            {errors.date ? <FieldError>{errors.date}</FieldError> : null}
          </div>

          <div>
            <Label htmlFor="time">Time</Label>
            <Input
              id="time"
              type="time"
              value={form.time}
              onChange={(event) => updateField("time", event.target.value)}
              error={Boolean(errors.time)}
            />
            {errors.time ? <FieldError>{errors.time}</FieldError> : null}
          </div>

          <div>
            <Label htmlFor="timezone">Timezone</Label>
            <Select
              id="timezone"
              value={form.timezone}
              onChange={(event) => updateField("timezone", event.target.value)}
              error={Boolean(errors.timezone)}
            >
              <option value="">Select timezone</option>
              {timezones.map((timezone) => (
                <option key={timezone} value={timezone}>
                  {timezone}
                </option>
              ))}
            </Select>
            {errors.timezone ? <FieldError>{errors.timezone}</FieldError> : null}
          </div>

          <div>
            <Label htmlFor="duration">Expected duration</Label>
            <Select
              id="duration"
              value={form.duration}
              onChange={(event) => updateField("duration", event.target.value)}
            >
              <option value="">Select duration</option>
              {durations.map((duration) => (
                <option key={duration} value={duration}>
                  {duration}
                </option>
              ))}
            </Select>
          </div>

          <div>
            <Label htmlFor="language">Interview language</Label>
            <Select
              id="language"
              value={form.language}
              onChange={(event) => updateField("language", event.target.value)}
            >
              <option value="">Select language</option>
              {languages.map((language) => (
                <option key={language} value={language}>
                  {language}
                </option>
              ))}
            </Select>
          </div>

          <div>
            <Label htmlFor="expiryDate">Expiry date</Label>
            <Input
              id="expiryDate"
              type="date"
              value={form.expiryDate}
              onChange={(event) => updateField("expiryDate", event.target.value)}
            />
          </div>
        </div>
      </Card>

      <Card className="bg-white">
        <h2 className="mb-4 text-sm font-semibold text-foreground">Instructions & settings</h2>
        <div className="flex flex-col gap-4">
          <div>
            <Label htmlFor="instructions">Instructions for the candidate</Label>
            <Textarea
              id="instructions"
              rows={3}
              value={form.instructions}
              onChange={(event) => updateField("instructions", event.target.value)}
              placeholder="e.g. Join 5 minutes early and have a valid ID ready."
            />
          </div>

          <div className="flex flex-col gap-3 sm:flex-row sm:gap-8">
            <label className="flex items-center gap-2 text-sm text-foreground">
              <input
                type="checkbox"
                checked={form.recordingEnabled}
                onChange={(event) => updateField("recordingEnabled", event.target.checked)}
                className="h-4 w-4 rounded border-border text-brand-500 focus:ring-brand-500/30"
              />
              Record this interview
            </label>
            <label className="flex items-center gap-2 text-sm text-foreground">
              <input
                type="checkbox"
                checked={form.reminder24h}
                onChange={(event) => updateField("reminder24h", event.target.checked)}
                className="h-4 w-4 rounded border-border text-brand-500 focus:ring-brand-500/30"
              />
              Remind 24 hours before
            </label>
            <label className="flex items-center gap-2 text-sm text-foreground">
              <input
                type="checkbox"
                checked={form.reminder1h}
                onChange={(event) => updateField("reminder1h", event.target.checked)}
                className="h-4 w-4 rounded border-border text-brand-500 focus:ring-brand-500/30"
              />
              Remind 1 hour before
            </label>
          </div>
        </div>
      </Card>

      <Card className="bg-white">
        <div className="flex flex-col gap-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-sm font-semibold text-foreground">Interview UID</h2>
              <p className="mt-1 text-sm text-muted">
                Generate a unique identifier the candidate will use to join.
              </p>
            </div>
            <Button type="button" variant="secondary" size="sm" onClick={handleGenerateUid}>
              Generate Interview UID
            </Button>
          </div>
          <UidPreview uid={uid} />
        </div>
      </Card>

      <div className="flex justify-end">
        <Button
          type="button"
          variant="primary"
          size="lg"
          disabled={status === "submitting"}
          onClick={() => void handleSchedule()}
        >
          {status === "submitting" ? "Scheduling..." : "Schedule and Send Invitation"}
        </Button>
      </div>
    </form>
  );
}
