"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { Badge } from "@/components/ui/Badge";
import type { BadgeVariant } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Label } from "@/components/ui/Label";
import { Select } from "@/components/ui/Select";
import { Textarea } from "@/components/ui/Textarea";
import { EmptyState } from "@/components/dashboard/EmptyState";
import { FormStatusBanner } from "@/components/dashboard/FormStatusBanner";
import { candidateStages } from "@/lib/mock-data";
import type { Candidate, CandidateStage, Interview, InterviewStatus, Job } from "@/lib/mock-data";
import {
  recommendationBadgeVariant,
  type InterviewReport,
  type RecruiterNote,
} from "@/lib/mock-reports";
import type { TimelineEvent } from "@/lib/timelines";
import { resetCandidatePassword } from "@/server/actions/candidates";

const stageVariant: Record<CandidateStage, BadgeVariant> = {
  Applied: "neutral",
  Screening: "warning",
  Interview: "brand",
  Offer: "success",
  Hired: "success",
  Rejected: "dark",
};

const interviewStatusVariant: Record<InterviewStatus, BadgeVariant> = {
  "Not Scheduled": "neutral",
  Scheduled: "warning",
  "In Progress": "brand",
  Completed: "success",
  Cancelled: "dark",
  Expired: "dark",
};

type CandidateDetailClientProps = {
  candidate: Candidate;
  job: Job;
  candidateInterviews: Interview[];
  candidateReports: InterviewReport[];
  initialNotes: RecruiterNote[];
  timeline: TimelineEvent[];
};

export function CandidateDetailClient({
  candidate,
  job,
  candidateInterviews,
  candidateReports,
  initialNotes,
  timeline,
}: CandidateDetailClientProps) {
  const [stage, setStage] = useState<CandidateStage>(candidate.stage);
  const [showMoveStage, setShowMoveStage] = useState(false);
  const [pendingStage, setPendingStage] = useState<CandidateStage>(candidate.stage);
  const [stageMessage, setStageMessage] = useState<string | null>(null);
  const [notes, setNotes] = useState<RecruiterNote[]>(initialNotes);
  const [newNote, setNewNote] = useState("");
  const noteSectionRef = useRef<HTMLDivElement | null>(null);
  const [portalPassword, setPortalPassword] = useState<string | null>(null);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [isResettingPassword, setIsResettingPassword] = useState(false);

  const handleResetPassword = async () => {
    setIsResettingPassword(true);
    setPasswordError(null);
    const result = await resetCandidatePassword(candidate.id);
    setIsResettingPassword(false);
    if (!result.ok) {
      setPasswordError(result.error);
      return;
    }
    setPortalPassword(result.data.portalPassword);
  };

  const handleSaveStage = () => {
    setStage(pendingStage);
    setStageMessage(`Pipeline stage updated to ${pendingStage} (mock only).`);
    setShowMoveStage(false);
  };

  const handleAddNoteClick = () => {
    noteSectionRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
  };

  const handleSubmitNote = () => {
    if (!newNote.trim()) return;
    setNotes((prev) => [...prev, { author: "Riya Sharma", date: "Just now", text: newNote.trim() }]);
    setNewNote("");
  };

  const scheduleHref = `/dashboard/interviews/new?candidate=${encodeURIComponent(candidate.id)}`;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">
            {candidate.name}
          </h1>
          <p className="mt-1 text-sm text-muted">
            {candidate.appliedRole} · {candidate.experience}
          </p>
        </div>
        <Badge variant={stageVariant[stage]}>{stage}</Badge>
      </div>

      {stageMessage ? <FormStatusBanner variant="success" message={stageMessage} /> : null}

      <Card className="">
        <div className="flex flex-wrap gap-3">
          <Button href={scheduleHref} variant="primary" size="sm">
            Schedule Interview
          </Button>
          <Button type="button" variant="secondary" size="sm" onClick={handleAddNoteClick}>
            Add Note
          </Button>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={() => setShowMoveStage((v) => !v)}
          >
            Move Stage
          </Button>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            disabled={isResettingPassword}
            onClick={() => void handleResetPassword()}
          >
            {isResettingPassword ? "Resetting…" : "Reset portal password"}
          </Button>
        </div>

        {passwordError ? (
          <div className="mt-4">
            <FormStatusBanner variant="error" message={passwordError} />
          </div>
        ) : null}

        {portalPassword ? (
          <div className="mt-4 rounded-lg border border-border bg-surface-muted p-4">
            <p className="text-sm font-medium text-foreground">Portal login</p>
            <p className="mt-1 text-xs text-muted">
              {`Share these with ${candidate.name} directly — the password won't be shown again.`}
            </p>
            <div className="mt-3 flex flex-col gap-2 text-sm">
              <div className="flex items-center justify-between gap-2 rounded border border-border bg-surface px-3 py-2">
                <span className="text-muted">Email</span>
                <span className="font-mono text-foreground">{candidate.email}</span>
              </div>
              <div className="flex items-center justify-between gap-2 rounded border border-border bg-surface px-3 py-2">
                <span className="text-muted">Password</span>
                <span className="font-mono text-foreground">{portalPassword}</span>
              </div>
            </div>
          </div>
        ) : null}

        {showMoveStage ? (
          <div className="mt-4 flex flex-col gap-3 rounded-lg border border-border p-4 sm:flex-row sm:items-end">
            <div className="flex-1">
              <Label htmlFor="pipelineStage">Pipeline stage</Label>
              <Select
                id="pipelineStage"
                value={pendingStage}
                onChange={(event) => setPendingStage(event.target.value as CandidateStage)}
              >
                {candidateStages.map((option) => (
                  <option key={option} value={option}>
                    {option}
                  </option>
                ))}
              </Select>
            </div>
            <Button type="button" variant="primary" size="sm" onClick={handleSaveStage}>
              Save
            </Button>
          </div>
        ) : null}
      </Card>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card className="">
          <h2 className="mb-3 text-sm font-semibold text-foreground">Candidate profile</h2>
          <dl className="flex flex-col gap-2 text-sm">
            <div className="flex justify-between gap-4">
              <dt className="text-muted">Email</dt>
              <dd className="text-foreground">{candidate.email}</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-muted">Phone</dt>
              <dd className="text-foreground">{candidate.phone}</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-muted">Location</dt>
              <dd className="text-foreground">{candidate.location}</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-muted">Source</dt>
              <dd className="text-foreground">{candidate.source}</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-muted">Applied</dt>
              <dd className="text-foreground">{candidate.appliedDate}</dd>
            </div>
          </dl>
        </Card>

        <Card className="">
          <h2 className="mb-3 text-sm font-semibold text-foreground">Applied job & skills</h2>
          <p className="text-sm font-medium text-foreground">{job.title}</p>
          <p className="mt-1 text-sm text-muted">
            {job.department} · {job.location}
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            {candidate.skills.map((skill) => (
              <Badge key={skill} variant="neutral">
                {skill}
              </Badge>
            ))}
          </div>
        </Card>
      </div>

      <Card className="">
        <h2 className="mb-3 text-sm font-semibold text-foreground">Resume</h2>
        <EmptyState
          title="No resume on file"
          description="This candidate record doesn't have an attached resume file yet."
        />
      </Card>

      <Card className="p-0">
        <h2 className="p-6 pb-0 text-sm font-semibold text-foreground">Interview history</h2>
        {candidateInterviews.length === 0 ? (
          <div className="p-6">
            <EmptyState
              title="No interviews yet"
              description="Schedule an interview to start this candidate's history."
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="mt-4 w-full text-left text-sm">
              <thead>
                <tr className="border-b border-border text-xs uppercase tracking-wide text-muted">
                  <th className="px-6 py-3 font-medium">Type</th>
                  <th className="px-6 py-3 font-medium">Date</th>
                  <th className="px-6 py-3 font-medium">Status</th>
                  <th className="px-6 py-3 font-medium">Actions</th>
                </tr>
              </thead>
              <tbody>
                {candidateInterviews.map((interview) => (
                  <tr key={interview.id} className="border-b border-border last:border-0 hover:bg-surface-muted">
                    <td className="px-6 py-4 font-medium text-foreground">{interview.type}</td>
                    <td className="px-6 py-4 text-muted">
                      {interview.date} · {interview.time}
                    </td>
                    <td className="px-6 py-4">
                      <Badge variant={interviewStatusVariant[interview.status]}>
                        {interview.status}
                      </Badge>
                    </td>
                    <td className="px-6 py-4">
                      <Link
                        href={`/dashboard/interviews/${interview.id}`}
                        className="text-sm font-medium text-brand-600 hover:underline"
                      >
                        View
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <Card className="">
        <h2 className="mb-3 text-sm font-semibold text-foreground">Scorecards</h2>
        {candidateReports.length === 0 ? (
          <EmptyState
            title="No scorecards yet"
            description="Scorecards appear here once an interview report has been generated."
          />
        ) : (
          <div className="flex flex-col gap-3">
            {candidateReports.map((report) => (
              <div
                key={report.id}
                className="flex flex-col gap-2 rounded-lg border border-border p-4 sm:flex-row sm:items-center sm:justify-between"
              >
                <div>
                  <p className="text-sm font-medium text-foreground">
                    {report.overallScore !== null ? `${report.overallScore.toFixed(1)} / 10` : "Insufficient Evidence"}
                  </p>
                  <Badge variant={recommendationBadgeVariant[report.aiRecommendation]} className="mt-1">
                    {report.aiRecommendation}
                  </Badge>
                </div>
                <Link
                  href={`/dashboard/reports/${report.id}`}
                  className="text-sm font-medium text-brand-600 hover:underline"
                >
                  View report
                </Link>
              </div>
            ))}
          </div>
        )}
      </Card>

      <Card className="">
        <h2 className="mb-3 text-sm font-semibold text-foreground">Notes</h2>
        {notes.length === 0 ? (
          <p className="text-sm text-muted">No notes yet. Add the first one below.</p>
        ) : (
          <div className="flex flex-col gap-3">
            {notes.map((note, index) => (
              <div key={index} className="rounded-lg border border-border p-4">
                <div className="flex items-center justify-between text-xs text-muted">
                  <span className="font-semibold text-foreground">{note.author}</span>
                  <span>{note.date}</span>
                </div>
                <p className="mt-2 text-sm text-muted">{note.text}</p>
              </div>
            ))}
          </div>
        )}

        <div ref={noteSectionRef} className="mt-4">
          <Label htmlFor="candidateNote">Add a note</Label>
          <Textarea
            id="candidateNote"
            rows={3}
            value={newNote}
            onChange={(event) => setNewNote(event.target.value)}
            placeholder="Share context or feedback about this candidate."
          />
          <Button
            type="button"
            size="sm"
            className="mt-3"
            disabled={!newNote.trim()}
            onClick={handleSubmitNote}
          >
            Add Note
          </Button>
        </div>
      </Card>

      <Card className="">
        <h2 className="mb-4 text-sm font-semibold text-foreground">Activity timeline</h2>
        <div className="flex flex-col gap-4">
          {timeline.map((event, index) => (
            <div key={index} className="flex items-start gap-3">
              <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-brand-500" />
              <div>
                <p className="text-sm font-medium text-foreground">{event.label}</p>
                <p className="text-xs text-muted">{event.date}</p>
              </div>
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}
