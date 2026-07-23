"use client";

import { useState } from "react";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Label } from "@/components/ui/Label";
import { Select } from "@/components/ui/Select";
import { Textarea } from "@/components/ui/Textarea";
import { Tabs } from "@/components/dashboard/Tabs";
import type { TabItem } from "@/components/dashboard/Tabs";
import { FormStatusBanner } from "@/components/dashboard/FormStatusBanner";
import { AiAdvisoryNotice } from "@/components/reports/AiAdvisoryNotice";
import { useMockSubmit } from "@/lib/useMockSubmit";
import type { Candidate, Interview, Job } from "@/lib/mock-data";
import {
  humanDecisionBadgeVariant,
  humanDecisions,
  humanReviewStatusBadgeVariant,
  recommendationBadgeVariant,
  type AuditEvent,
  type HumanDecision,
  type InterviewReport,
  type RecruiterNote,
} from "@/lib/mock-reports";

const tabs: TabItem[] = [
  { id: "overview", label: "Overview" },
  { id: "competencies", label: "Competencies" },
  { id: "transcript", label: "Transcript" },
  { id: "notes", label: "Notes" },
  { id: "audit", label: "Audit History" },
];

type ReportDetailClientProps = {
  report: InterviewReport;
  interview: Interview;
  candidate: Candidate;
  job: Job;
};

export function ReportDetailClient({ report, interview, candidate, job }: ReportDetailClientProps) {
  const [activeTab, setActiveTab] = useState("overview");
  const [humanReviewStatus, setHumanReviewStatus] = useState(report.humanReviewStatus);
  const [humanDecision, setHumanDecision] = useState<HumanDecision | "">(report.humanDecision ?? "");
  const [decisionNotes, setDecisionNotes] = useState("");
  const [overrideEnabled, setOverrideEnabled] = useState(false);
  const [overrideReason, setOverrideReason] = useState("");
  const [overrideApplied, setOverrideApplied] = useState(false);
  const [notes, setNotes] = useState<RecruiterNote[]>(report.notes);
  const [newNote, setNewNote] = useState("");
  const [auditHistory, setAuditHistory] = useState<AuditEvent[]>(report.auditHistory);
  const decisionSubmit = useMockSubmit(500);
  const overrideSubmit = useMockSubmit(500);
  const noteSubmit = useMockSubmit(400);

  const appendAudit = (action: string) => {
    setAuditHistory((prev) => [
      ...prev,
      { timestamp: "Just now", actor: "Riya Sharma", action },
    ]);
  };

  const handleSaveDecision = async () => {
    if (!humanDecision) return;
    await decisionSubmit.submit();
    setHumanReviewStatus("Reviewed");
    appendAudit(
      `Selected human decision: ${humanDecision}.${decisionNotes ? ` Note: ${decisionNotes}` : ""}`,
    );
  };

  const handleSaveOverride = async () => {
    if (!overrideReason.trim()) return;
    await overrideSubmit.submit();
    setOverrideApplied(true);
    appendAudit(`Recruiter override recorded. Reason: ${overrideReason}`);
  };

  const handleAddNote = async () => {
    if (!newNote.trim()) return;
    await noteSubmit.submit();
    setNotes((prev) => [...prev, { author: "Riya Sharma", date: "Just now", text: newNote.trim() }]);
    appendAudit("Added a recruiter note.");
    setNewNote("");
    noteSubmit.reset();
  };

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">
            {candidate.name}
          </h1>
          <p className="mt-1 text-sm text-muted">
            {job.title} · {interview.uid} · Completed {report.completionDate}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Badge variant={recommendationBadgeVariant[report.aiRecommendation]}>
            {report.aiRecommendation}
          </Badge>
          {overrideApplied ? <Badge variant="warning">Recruiter Override Applied</Badge> : null}
          <Badge variant={humanReviewStatusBadgeVariant[humanReviewStatus]}>
            {humanReviewStatus}
          </Badge>
          <Badge variant={report.completionStatus === "Completed" ? "success" : "dark"}>
            {report.completionStatus}
          </Badge>
        </div>
      </div>

      <AiAdvisoryNotice />

      <Card className="bg-white p-0">
        <Tabs tabs={tabs} activeTab={activeTab} onChange={setActiveTab} />

        <div className="p-6">
          {activeTab === "overview" ? (
            <div className="flex flex-col gap-6">
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="rounded-lg border border-border p-4">
                  <h2 className="text-sm font-semibold text-foreground">Candidate profile</h2>
                  <dl className="mt-3 flex flex-col gap-2 text-sm">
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
                      <dt className="text-muted">Experience</dt>
                      <dd className="text-foreground">{candidate.experience}</dd>
                    </div>
                  </dl>
                </div>

                <div className="rounded-lg border border-border p-4">
                  <h2 className="text-sm font-semibold text-foreground">Job information</h2>
                  <dl className="mt-3 flex flex-col gap-2 text-sm">
                    <div className="flex justify-between gap-4">
                      <dt className="text-muted">Role</dt>
                      <dd className="text-foreground">{job.title}</dd>
                    </div>
                    <div className="flex justify-between gap-4">
                      <dt className="text-muted">Department</dt>
                      <dd className="text-foreground">{job.department}</dd>
                    </div>
                    <div className="flex justify-between gap-4">
                      <dt className="text-muted">Location</dt>
                      <dd className="text-foreground">{job.location}</dd>
                    </div>
                    <div className="flex justify-between gap-4">
                      <dt className="text-muted">Interview duration</dt>
                      <dd className="text-foreground">{report.durationMinutes} minutes</dd>
                    </div>
                  </dl>
                </div>
              </div>

              <div className="rounded-lg border border-border p-4">
                <h2 className="text-sm font-semibold text-foreground">Overall evidence score</h2>
                {report.overallScore !== null ? (
                  <p className="mt-2 text-3xl font-semibold tracking-tight text-foreground">
                    {report.overallScore.toFixed(1)}{" "}
                    <span className="text-base font-normal text-muted">/ 10</span>
                  </p>
                ) : (
                  <div className="mt-2">
                    <Badge variant="neutral">Insufficient Evidence</Badge>
                  </div>
                )}
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="rounded-lg border border-border p-4">
                  <h2 className="text-sm font-semibold text-foreground">Strengths</h2>
                  {report.strengths.length === 0 ? (
                    <p className="mt-2 text-sm text-muted">No strengths recorded.</p>
                  ) : (
                    <ul className="mt-2 flex flex-col gap-2 text-sm text-muted">
                      {report.strengths.map((strength) => (
                        <li key={strength} className="flex items-start gap-2">
                          <span className="mt-0.5 h-1.5 w-1.5 shrink-0 rounded-full bg-green-500" />
                          {strength}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                <div className="rounded-lg border border-border p-4">
                  <h2 className="text-sm font-semibold text-foreground">
                    Areas requiring clarification
                  </h2>
                  {report.clarificationAreas.length === 0 ? (
                    <p className="mt-2 text-sm text-muted">None identified.</p>
                  ) : (
                    <ul className="mt-2 flex flex-col gap-2 text-sm text-muted">
                      {report.clarificationAreas.map((area) => (
                        <li key={area} className="flex items-start gap-2">
                          <span className="mt-0.5 h-1.5 w-1.5 shrink-0 rounded-full bg-amber-500" />
                          {area}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>

              {report.missingEvidence.length > 0 ? (
                <div className="rounded-lg border border-border bg-surface-muted p-4">
                  <h2 className="text-sm font-semibold text-foreground">Missing evidence</h2>
                  <ul className="mt-2 flex flex-col gap-2 text-sm text-muted">
                    {report.missingEvidence.map((item) => (
                      <li key={item} className="flex items-start gap-2">
                        <span className="mt-0.5 h-1.5 w-1.5 shrink-0 rounded-full bg-muted" />
                        {item}
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}

              <div className="rounded-lg border border-border p-4">
                <h2 className="text-sm font-semibold text-foreground">Final human decision</h2>
                <p className="mt-1 text-sm text-muted">
                  This decision is made entirely by an authorised human reviewer.
                </p>

                {decisionSubmit.status === "success" ? (
                  <div className="mt-4">
                    <FormStatusBanner
                      variant="success"
                      message={`Decision saved: ${humanDecision}. This is a UI-only mock — no backend has been updated.`}
                    />
                  </div>
                ) : null}

                <div className="mt-4 grid gap-4 sm:grid-cols-2">
                  <div>
                    <Label htmlFor="humanDecision">Decision</Label>
                    <Select
                      id="humanDecision"
                      value={humanDecision}
                      onChange={(event) => setHumanDecision(event.target.value as HumanDecision)}
                    >
                      <option value="">Select a decision</option>
                      {humanDecisions.map((decision) => (
                        <option key={decision} value={decision}>
                          {decision}
                        </option>
                      ))}
                    </Select>
                  </div>
                  {humanDecision ? (
                    <div className="flex items-end">
                      <Badge variant={humanDecisionBadgeVariant[humanDecision]}>
                        {humanDecision}
                      </Badge>
                    </div>
                  ) : null}
                </div>

                <div className="mt-4">
                  <Label htmlFor="decisionNotes">Decision rationale (optional)</Label>
                  <Textarea
                    id="decisionNotes"
                    rows={3}
                    value={decisionNotes}
                    onChange={(event) => setDecisionNotes(event.target.value)}
                    placeholder="Why did you make this decision?"
                  />
                </div>

                <Button
                  type="button"
                  size="md"
                  className="mt-4"
                  disabled={!humanDecision || decisionSubmit.status === "submitting"}
                  onClick={() => void handleSaveDecision()}
                >
                  {decisionSubmit.status === "submitting" ? "Saving..." : "Save Decision"}
                </Button>
              </div>

              <div className="rounded-lg border border-border p-4">
                <h2 className="text-sm font-semibold text-foreground">Recruiter override</h2>
                <p className="mt-1 text-sm text-muted">
                  Use this if you disagree with the AI&apos;s evidence assessment above. This does
                  not change the final hiring decision — it only records that a human reviewer
                  disagreed with the AI&apos;s characterization of the evidence.
                </p>

                {overrideSubmit.status === "success" ? (
                  <div className="mt-4">
                    <FormStatusBanner
                      variant="success"
                      message="Override recorded and added to the audit history."
                    />
                  </div>
                ) : null}

                <label className="mt-4 flex items-center gap-2 text-sm text-foreground">
                  <input
                    type="checkbox"
                    checked={overrideEnabled}
                    onChange={(event) => setOverrideEnabled(event.target.checked)}
                    className="h-4 w-4 rounded border-border text-brand-500 focus:ring-brand-500/30"
                  />
                  Override AI recommendation
                </label>

                {overrideEnabled ? (
                  <>
                    <div className="mt-3">
                      <Label htmlFor="overrideReason">Reason for override</Label>
                      <Textarea
                        id="overrideReason"
                        rows={3}
                        value={overrideReason}
                        onChange={(event) => setOverrideReason(event.target.value)}
                        placeholder="Explain why you disagree with the AI's evidence assessment."
                      />
                    </div>
                    <Button
                      type="button"
                      variant="secondary"
                      size="md"
                      className="mt-3"
                      disabled={!overrideReason.trim() || overrideSubmit.status === "submitting"}
                      onClick={() => void handleSaveOverride()}
                    >
                      {overrideSubmit.status === "submitting" ? "Saving..." : "Save Override"}
                    </Button>
                  </>
                ) : null}
              </div>
            </div>
          ) : null}

          {activeTab === "competencies" ? (
            <div className="grid gap-4 sm:grid-cols-2">
              {report.competencies.map((competency) => (
                <div key={competency.name} className="rounded-lg border border-border p-4">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-semibold text-foreground">{competency.name}</h3>
                    {competency.score !== null ? (
                      <span className="text-lg font-semibold text-foreground">
                        {competency.score.toFixed(1)}
                        <span className="text-xs font-normal text-muted"> / 10</span>
                      </span>
                    ) : (
                      <Badge variant="neutral">Insufficient Evidence</Badge>
                    )}
                  </div>
                  {competency.evidence.length > 0 ? (
                    <ul className="mt-3 flex flex-col gap-2 text-sm text-muted">
                      {competency.evidence.map((item) => (
                        <li key={item} className="flex items-start gap-2">
                          <span className="mt-0.5 h-1.5 w-1.5 shrink-0 rounded-full bg-brand-300" />
                          {item}
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="mt-3 text-sm text-muted">
                      No supporting evidence was captured for this competency.
                    </p>
                  )}
                </div>
              ))}
            </div>
          ) : null}

          {activeTab === "transcript" ? (
            <div className="flex flex-col gap-8">
              <div>
                <h2 className="mb-3 text-sm font-semibold text-foreground">Questions & answers</h2>
                <div className="flex flex-col gap-4">
                  {report.questionsAndAnswers.map((qa, index) => (
                    <div key={index} className="rounded-lg border border-border p-4">
                      <p className="text-sm font-semibold text-foreground">{qa.question}</p>
                      <p className="mt-2 text-sm text-muted">{qa.answer}</p>
                      <p className="mt-2 text-xs font-medium text-brand-600">
                        Evidence: {qa.evidence}
                      </p>
                    </div>
                  ))}
                </div>
              </div>

              <div>
                <h2 className="mb-3 text-sm font-semibold text-foreground">Full transcript</h2>
                <div className="flex flex-col gap-3">
                  {report.transcript.map((segment, index) => (
                    <div key={index} className="flex gap-3">
                      <span className="w-14 shrink-0 pt-2 font-mono text-xs text-muted">
                        {segment.timestamp}
                      </span>
                      <div
                        className={`flex-1 rounded-lg px-3 py-2 text-sm ${
                          segment.speaker === "AI"
                            ? "bg-surface-muted text-foreground"
                            : "bg-brand-50 text-foreground"
                        }`}
                      >
                        <span className="mr-2 text-xs font-semibold uppercase tracking-wide text-muted">
                          {segment.speaker}
                        </span>
                        {segment.text}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          ) : null}

          {activeTab === "notes" ? (
            <div className="flex flex-col gap-4">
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

              <div className="rounded-lg border border-border p-4">
                <Label htmlFor="newNote">Add a note</Label>
                <Textarea
                  id="newNote"
                  rows={3}
                  value={newNote}
                  onChange={(event) => setNewNote(event.target.value)}
                  placeholder="Share context or feedback for the hiring team."
                />
                <Button
                  type="button"
                  size="sm"
                  className="mt-3"
                  disabled={!newNote.trim() || noteSubmit.status === "submitting"}
                  onClick={() => void handleAddNote()}
                >
                  {noteSubmit.status === "submitting" ? "Adding..." : "Add Note"}
                </Button>
              </div>
            </div>
          ) : null}

          {activeTab === "audit" ? (
            <div className="flex flex-col gap-3">
              {[...auditHistory].reverse().map((event, index) => (
                <div key={index} className="flex gap-3 rounded-lg border border-border p-4">
                  <div className="flex-1">
                    <p className="text-sm text-foreground">{event.action}</p>
                    <p className="mt-1 text-xs text-muted">
                      {event.actor} · {event.timestamp}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          ) : null}
        </div>
      </Card>
    </div>
  );
}
