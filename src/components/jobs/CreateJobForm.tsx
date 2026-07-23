"use client";

import { useEffect, useState } from "react";
import type { MouseEvent } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { FieldError } from "@/components/ui/FieldError";
import { Input } from "@/components/ui/Input";
import { Label } from "@/components/ui/Label";
import { Select } from "@/components/ui/Select";
import { Textarea } from "@/components/ui/Textarea";
import { FormStatusBanner } from "@/components/dashboard/FormStatusBanner";
import {
  EMPLOYMENT_TYPE_TO_ENUM,
  EXPERIENCE_LEVEL_TO_ENUM,
  JOB_STATUS_TO_ENUM,
  WORK_ARRANGEMENT_TO_ENUM,
} from "@/lib/enum-mappings";
import {
  departments,
  employmentTypes,
  experienceLevels,
  jobStatuses,
  locations,
  workArrangements,
} from "@/lib/mock-data";
import { createJob } from "@/server/actions/jobs";
import type { StaffOption } from "@/server/data/staff";
import { siteConfig } from "@/config/site";

type FormState = {
  title: string;
  department: string;
  location: string;
  employmentType: string;
  workArrangement: string;
  experienceLevel: string;
  description: string;
  requiredSkills: string;
  preferredSkills: string;
  responsibilities: string;
  minQualifications: string;
  hiringManager: string;
  recruiter: string;
  openings: string;
  status: string;
};

const initialState: FormState = {
  title: "",
  department: "",
  location: "",
  employmentType: "",
  workArrangement: "",
  experienceLevel: "",
  description: "",
  requiredSkills: "",
  preferredSkills: "",
  responsibilities: "",
  minQualifications: "",
  hiringManager: "",
  recruiter: "",
  openings: "1",
  status: "Draft",
};

type FormErrors = Partial<Record<keyof FormState, string>>;

type SubmitStatus = "idle" | "submitting" | "success";

type CreateJobFormProps = {
  hiringManagers: StaffOption[];
  recruiters: StaffOption[];
};

export function CreateJobForm({ hiringManagers, recruiters }: CreateJobFormProps) {
  const router = useRouter();
  const [form, setForm] = useState<FormState>(initialState);
  const [errors, setErrors] = useState<FormErrors>({});
  const [publishAttempted, setPublishAttempted] = useState(false);
  const [status, setStatus] = useState<SubmitStatus>("idle");
  const [dbNotice, setDbNotice] = useState<string | null>(null);
  const [serverError, setServerError] = useState<string | null>(null);

  const updateField = (field: keyof FormState, value: string) => {
    setForm((prev) => ({ ...prev, [field]: value }));
  };

  // Only redirect back to the (now-refreshed) Jobs list when the job was
  // really created — the mock-only fallback path stays on this page so the
  // success message remains visible, matching its previous behavior.
  useEffect(() => {
    if (status !== "success" || dbNotice) return;
    const timer = setTimeout(() => {
      router.push(siteConfig.jobsHref);
      router.refresh();
    }, 1200);
    return () => clearTimeout(timer);
  }, [status, dbNotice, router]);

  const validate = (requireAll: boolean): FormErrors => {
    const nextErrors: FormErrors = {};

    if (!form.title.trim()) {
      nextErrors.title = "Job title is required.";
    }

    if (requireAll) {
      if (!form.department) nextErrors.department = "Select a department.";
      if (!form.location) nextErrors.location = "Select a location.";
      if (!form.employmentType) nextErrors.employmentType = "Select an employment type.";
      if (!form.workArrangement) nextErrors.workArrangement = "Select a work arrangement.";
      if (!form.experienceLevel) nextErrors.experienceLevel = "Select an experience level.";
      if (!form.description.trim()) nextErrors.description = "Job description is required.";
      if (!form.hiringManager) nextErrors.hiringManager = "Select a hiring manager.";
      if (!form.recruiter) nextErrors.recruiter = "Select a recruiter.";
      if (!form.openings || Number(form.openings) < 1) {
        nextErrors.openings = "Enter at least 1 opening.";
      }
    }

    return nextErrors;
  };

  const handleAction = async (
    event: MouseEvent<HTMLButtonElement>,
    action: "draft" | "publish",
  ) => {
    event.preventDefault();
    setPublishAttempted(action === "publish");

    const nextErrors = validate(action === "publish");
    setErrors(nextErrors);

    if (Object.keys(nextErrors).length > 0) {
      return;
    }

    const finalStatus = action === "publish" ? "Open" : form.status;
    if (action === "publish") {
      updateField("status", "Open");
    }

    setStatus("submitting");
    setDbNotice(null);
    setServerError(null);

    const result = await createJob({
      title: form.title,
      department: form.department,
      location: form.location,
      employmentType: EMPLOYMENT_TYPE_TO_ENUM[form.employmentType],
      workArrangement: WORK_ARRANGEMENT_TO_ENUM[form.workArrangement],
      experienceLevel: EXPERIENCE_LEVEL_TO_ENUM[form.experienceLevel],
      status: JOB_STATUS_TO_ENUM[finalStatus] ?? "DRAFT",
      description: form.description,
      requiredSkills: form.requiredSkills
        .split(/[,\n]/)
        .map((skill) => skill.trim())
        .filter(Boolean),
      preferredSkills: form.preferredSkills
        .split(/[,\n]/)
        .map((skill) => skill.trim())
        .filter(Boolean),
      responsibilities: form.responsibilities || undefined,
      minQualifications: form.minQualifications || undefined,
      openings: Number(form.openings) || 1,
      hiringManagerId: form.hiringManager || undefined,
      recruiterId: form.recruiter || undefined,
    });

    if (result.ok) {
      setStatus("success");
      return;
    }

    if (result.code === "DB_NOT_CONFIGURED") {
      // No database yet — fall back to the original mock-only success
      // behavior so the form keeps working in this environment, but say so.
      setDbNotice("Database not configured — running in mock-only mode.");
      setStatus("success");
      return;
    }

    setStatus("idle");
    setServerError(result.error);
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
          message={
            publishAttempted
              ? `"${form.title}" has been published${dbNotice ? " (mock data — not saved to a server)" : ""}.`
              : `"${form.title}" has been saved as a draft${dbNotice ? " (mock data — not saved to a server)" : ""}.`
          }
        />
      </Card>
    );
  }

  return (
    <form className="flex flex-col gap-6" noValidate>
      {serverError ? <FormStatusBanner variant="error" message={serverError} /> : null}
      {Object.keys(errors).length > 0 ? (
        <FormStatusBanner variant="error" message="Please fix the highlighted fields before continuing." />
      ) : null}

      <Card className="bg-white">
        <h2 className="mb-4 text-sm font-semibold text-foreground">Role details</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <Label htmlFor="title">Job title</Label>
            <Input
              id="title"
              value={form.title}
              onChange={(event) => updateField("title", event.target.value)}
              placeholder="e.g. Senior Frontend Engineer"
              error={Boolean(errors.title)}
            />
            {errors.title ? <FieldError>{errors.title}</FieldError> : null}
          </div>

          <div>
            <Label htmlFor="department">Department</Label>
            <Select
              id="department"
              value={form.department}
              onChange={(event) => updateField("department", event.target.value)}
              error={Boolean(errors.department)}
            >
              <option value="">Select department</option>
              {departments.map((option) => (
                <option key={option} value={option}>
                  {option}
                </option>
              ))}
            </Select>
            {errors.department ? <FieldError>{errors.department}</FieldError> : null}
          </div>

          <div>
            <Label htmlFor="location">Location</Label>
            <Select
              id="location"
              value={form.location}
              onChange={(event) => updateField("location", event.target.value)}
              error={Boolean(errors.location)}
            >
              <option value="">Select location</option>
              {locations.map((option) => (
                <option key={option} value={option}>
                  {option}
                </option>
              ))}
            </Select>
            {errors.location ? <FieldError>{errors.location}</FieldError> : null}
          </div>

          <div>
            <Label htmlFor="employmentType">Employment type</Label>
            <Select
              id="employmentType"
              value={form.employmentType}
              onChange={(event) => updateField("employmentType", event.target.value)}
              error={Boolean(errors.employmentType)}
            >
              <option value="">Select type</option>
              {employmentTypes.map((option) => (
                <option key={option} value={option}>
                  {option}
                </option>
              ))}
            </Select>
            {errors.employmentType ? <FieldError>{errors.employmentType}</FieldError> : null}
          </div>

          <div>
            <Label htmlFor="workArrangement">Work arrangement</Label>
            <Select
              id="workArrangement"
              value={form.workArrangement}
              onChange={(event) => updateField("workArrangement", event.target.value)}
              error={Boolean(errors.workArrangement)}
            >
              <option value="">Select arrangement</option>
              {workArrangements.map((option) => (
                <option key={option} value={option}>
                  {option}
                </option>
              ))}
            </Select>
            {errors.workArrangement ? <FieldError>{errors.workArrangement}</FieldError> : null}
          </div>

          <div>
            <Label htmlFor="experienceLevel">Experience level</Label>
            <Select
              id="experienceLevel"
              value={form.experienceLevel}
              onChange={(event) => updateField("experienceLevel", event.target.value)}
              error={Boolean(errors.experienceLevel)}
            >
              <option value="">Select level</option>
              {experienceLevels.map((option) => (
                <option key={option} value={option}>
                  {option}
                </option>
              ))}
            </Select>
            {errors.experienceLevel ? <FieldError>{errors.experienceLevel}</FieldError> : null}
          </div>

          <div>
            <Label htmlFor="openings">Number of openings</Label>
            <Input
              id="openings"
              type="number"
              min={1}
              value={form.openings}
              onChange={(event) => updateField("openings", event.target.value)}
              error={Boolean(errors.openings)}
            />
            {errors.openings ? <FieldError>{errors.openings}</FieldError> : null}
          </div>
        </div>
      </Card>

      <Card className="bg-white">
        <h2 className="mb-4 text-sm font-semibold text-foreground">Job content</h2>
        <div className="flex flex-col gap-4">
          <div>
            <Label htmlFor="description">Job description</Label>
            <Textarea
              id="description"
              rows={4}
              value={form.description}
              onChange={(event) => updateField("description", event.target.value)}
              placeholder="Summarize the role and what makes it exciting."
              error={Boolean(errors.description)}
            />
            {errors.description ? <FieldError>{errors.description}</FieldError> : null}
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <Label htmlFor="requiredSkills">Required skills</Label>
              <Textarea
                id="requiredSkills"
                rows={3}
                value={form.requiredSkills}
                onChange={(event) => updateField("requiredSkills", event.target.value)}
                placeholder="e.g. React, TypeScript, REST APIs"
              />
            </div>
            <div>
              <Label htmlFor="preferredSkills">Preferred skills</Label>
              <Textarea
                id="preferredSkills"
                rows={3}
                value={form.preferredSkills}
                onChange={(event) => updateField("preferredSkills", event.target.value)}
                placeholder="e.g. GraphQL, Design systems"
              />
            </div>
          </div>

          <div>
            <Label htmlFor="responsibilities">Responsibilities</Label>
            <Textarea
              id="responsibilities"
              rows={3}
              value={form.responsibilities}
              onChange={(event) => updateField("responsibilities", event.target.value)}
              placeholder="What will this person own day to day?"
            />
          </div>

          <div>
            <Label htmlFor="minQualifications">Minimum qualifications</Label>
            <Textarea
              id="minQualifications"
              rows={3}
              value={form.minQualifications}
              onChange={(event) => updateField("minQualifications", event.target.value)}
              placeholder="Baseline requirements a candidate must meet."
            />
          </div>
        </div>
      </Card>

      <Card className="bg-white">
        <h2 className="mb-4 text-sm font-semibold text-foreground">Ownership & status</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <Label htmlFor="hiringManager">Hiring manager</Label>
            <Select
              id="hiringManager"
              value={form.hiringManager}
              onChange={(event) => updateField("hiringManager", event.target.value)}
              error={Boolean(errors.hiringManager)}
            >
              <option value="">Select hiring manager</option>
              {hiringManagers.map((option) => (
                <option key={option.id} value={option.id}>
                  {option.name}
                </option>
              ))}
            </Select>
            {errors.hiringManager ? <FieldError>{errors.hiringManager}</FieldError> : null}
          </div>

          <div>
            <Label htmlFor="recruiter">Recruiter</Label>
            <Select
              id="recruiter"
              value={form.recruiter}
              onChange={(event) => updateField("recruiter", event.target.value)}
              error={Boolean(errors.recruiter)}
            >
              <option value="">Select recruiter</option>
              {recruiters.map((option) => (
                <option key={option.id} value={option.id}>
                  {option.name}
                </option>
              ))}
            </Select>
            {errors.recruiter ? <FieldError>{errors.recruiter}</FieldError> : null}
          </div>

          <div>
            <Label htmlFor="status">Status</Label>
            <Select
              id="status"
              value={form.status}
              onChange={(event) => updateField("status", event.target.value)}
            >
              {jobStatuses.map((option) => (
                <option key={option} value={option}>
                  {option}
                </option>
              ))}
            </Select>
          </div>
        </div>
      </Card>

      <div className="flex flex-col gap-3 sm:flex-row sm:justify-end">
        <Button
          type="button"
          variant="secondary"
          size="lg"
          disabled={status === "submitting"}
          onClick={(event) => void handleAction(event, "draft")}
        >
          {status === "submitting" && !publishAttempted ? "Saving draft..." : "Save Draft"}
        </Button>
        <Button
          type="button"
          variant="primary"
          size="lg"
          disabled={status === "submitting"}
          onClick={(event) => void handleAction(event, "publish")}
        >
          {status === "submitting" && publishAttempted ? "Publishing..." : "Publish"}
        </Button>
      </div>
    </form>
  );
}
