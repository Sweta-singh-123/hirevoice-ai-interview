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
import { saveHumanDecision } from "@/server/actions/decisions";
import { saveRecruiterNote } from "@/server/actions/notes";
import type { EvaluationDetail } from "@/server/data/evaluations";
import type { HumanDecisionType } from "@/generated/prisma/client";

const tabs: TabItem[] = [
  { id: "overview", label: "Overview" },
  { id: "competencies", label: "Competencies" },
  { id: "transcript", label: "Transcript" },
  { id: "notes", label: "Notes" },
];

const humanDecisions: HumanDecisionType[] = [
  "ADVANCE_TO_NEXT_ROUND",
  "HOLD",
  "REQUEST_ADDITIONAL_ASSESSMENT",
  "NOT_SELECTED",
  "HIRED",
];

const humanDecisionDisplay: Record<HumanDecisionType, string> = {
  ADVANCE_TO_NEXT_ROUND: "Advance to Next Round",
  HOLD: "Hold",
  REQUEST_ADDITIONAL_ASSESSMENT: "Request Additional Assessment",
  NOT_SELECTED: "Not Selected",
  HIRED: "Hired",
};

const humanDecisionBadgeVariant: Record<HumanDecisionType, "success" | "warning" | "neutral" | "dark"> = {
  ADVANCE_TO_NEXT_ROUND: "success",
  HOLD: "warning",
  REQUEST_ADDITIONAL_ASSESSMENT: "warning",
  NOT_SELECTED: "dark",
  HIRED: "success",
};

const recommendationDisplay: Record<string, string> = {
  STRONGLY_RECOMMENDED_FOR_HUMAN_REVIEW: "Strongly Recommended",
  RECOMMENDED_FOR_HUMAN_REVIEW: "Recommended",
  ADDITIONAL_REVIEW_REQUIRED: "Additional Review Required",
  INSUFFICIENT_EVIDENCE: "Insufficient Evidence",
  INTERVIEW_INCOMPLETE: "Incomplete Interview",
};

const recommendationBadgeVariant: Record<string, "success" | "warning" | "neutral" | "dark"> = {
  STRONGLY_RECOMMENDED_FOR_HUMAN_REVIEW: "success",
  RECOMMENDED_FOR_HUMAN_REVIEW: "success",
  ADDITIONAL_REVIEW_REQUIRED: "warning",
  INSUFFICIENT_EVIDENCE: "neutral",
  INTERVIEW_INCOMPLETE: "dark",
};

const humanReviewStatusBadgeVariant: Record<string, "success" | "warning" | "neutral" | "dark"> = {
  PENDING_REVIEW: "neutral",
  IN_REVIEW: "warning",
  REVIEWED: "success",
};

const humanReviewStatusDisplay: Record<string, string> = {
  PENDING_REVIEW: "Pending Review",
  IN_REVIEW: "In Review",
  REVIEWED: "Reviewed",
};

interface ReportDetailClientProps {
  evaluation: EvaluationDetail;
}

export function ReportDetailClient({ evaluation }: ReportDetailClientProps) {
  const [activeTab, setActiveTab] = useState("overview");
  const [humanDecision, setHumanDecision] = useState<HumanDecisionType | "">("");
  const [decisionNotes, setDecisionNotes] = useState("");
  const [decisionSubmitting, setDecisionSubmitting] = useState(false);
  const [decisionError, setDecisionError] = useState<string | null>(null);
  const [decisionSuccess, setDecisionSuccess] = useState(false);
  const [newNote, setNewNote] = useState("");
  const [noteSubmitting, setNoteSubmitting] = useState(false);
  const [noteError, setNoteError] = useState<string | null>(null);

  const completionDate = evaluation.interview.completedAt
    ? new Date(evaluation.interview.completedAt).toLocaleDateString()
    : "—";

  const handleSaveDecision = async () => {
    if (!humanDecision) return;

    setDecisionSubmitting(true);
    setDecisionError(null);
    setDecisionSuccess(false);

    const result = await saveHumanDecision({
      evaluationId: evaluation.id,
      decision: humanDecision,
      rationale: decisionNotes,
      isOverride: false,
    });

    setDecisionSubmitting(false);
    if (result.ok) {
      setDecisionSuccess(true);
      setDecisionNotes("");
      setHumanDecision("");
    } else {
      setDecisionError(result.error);
    }
  };

  const handleAddNote = async () => {
    if (!newNote.trim()) return;

    setNoteSubmitting(true);
    setNoteError(null);

    const result = await saveRecruiterNote({
      evaluationId: evaluation.id,
      text: newNote.trim(),
    });

    setNoteSubmitting(false);
    if (result.ok) {
      setNewNote("");
    } else {
      setNoteError(result.error);
    }
  };

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">
            {evaluation.candidateName}
          </h1>
          <p className="mt-1 text-sm text-muted">
            {evaluation.jobTitle} · Completed {completionDate}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Badge variant={recommendationBadgeVariant[evaluation.aiRecommendation]}>
            {recommendationDisplay[evaluation.aiRecommendation]}
          </Badge>
          <Badge variant={humanReviewStatusBadgeVariant[evaluation.humanReviewStatus]}>
            {humanReviewStatusDisplay[evaluation.humanReviewStatus]}
          </Badge>
          <Badge variant={evaluation.completionStatus === "COMPLETED" ? "success" : "dark"}>
            {evaluation.completionStatus === "COMPLETED" ? "Completed" : "Incomplete"}
          </Badge>
        </div>
      </div>

      <AiAdvisoryNotice />

      <Card className="bg-white p-0">
        <Tabs tabs={tabs} activeTab={activeTab} onChange={setActiveTab} />

        <div className="p-6">
          {activeTab === "overview" ? (
            <div className="flex flex-col gap-6">
              <div className="rounded-lg border border-border p-4">
                <h2 className="text-sm font-semibold text-foreground">Overall evidence score</h2>
                {evaluation.overallScore !== null ? (
                  <p className="mt-2 text-3xl font-semibold tracking-tight text-foreground">
                    {evaluation.overallScore.toFixed(1)}{" "}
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
                  {evaluation.strengths.length === 0 ? (
                    <p className="mt-2 text-sm text-muted">No strengths recorded.</p>
                  ) : (
                    <ul className="mt-2 flex flex-col gap-2 text-sm text-muted">
                      {evaluation.strengths.map((strength) => (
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
                  {evaluation.clarificationAreas.length === 0 ? (
                    <p className="mt-2 text-sm text-muted">None identified.</p>
                  ) : (
                    <ul className="mt-2 flex flex-col gap-2 text-sm text-muted">
                      {evaluation.clarificationAreas.map((area) => (
                        <li key={area} className="flex items-start gap-2">
                          <span className="mt-0.5 h-1.5 w-1.5 shrink-0 rounded-full bg-amber-500" />
                          {area}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>

              {evaluation.missingEvidence.length > 0 ? (
                <div className="rounded-lg border border-border bg-surface-muted p-4">
                  <h2 className="text-sm font-semibold text-foreground">Missing evidence</h2>
                  <ul className="mt-2 flex flex-col gap-2 text-sm text-muted">
                    {evaluation.missingEvidence.map((item) => (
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
                  This decision is made entirely by an authorised human reviewer. The AI provides evidence only.
                </p>

                {decisionSuccess ? (
                  <div className="mt-4">
                    <FormStatusBanner variant="success" message="Decision saved successfully." />
                  </div>
                ) : null}

                {decisionError ? (
                  <div className="mt-4">
                    <FormStatusBanner variant="error" message={decisionError} />
                  </div>
                ) : null}

                <div className="mt-4 grid gap-4 sm:grid-cols-2">
                  <div>
                    <Label htmlFor="humanDecision">Decision</Label>
                    <Select
                      id="humanDecision"
                      value={humanDecision}
                      onChange={(event) => setHumanDecision(event.target.value as HumanDecisionType)}
                      disabled={decisionSubmitting}
                    >
                      <option value="">Select a decision</option>
                      {humanDecisions.map((decision) => (
                        <option key={decision} value={decision}>
                          {humanDecisionDisplay[decision]}
                        </option>
                      ))}
                    </Select>
                  </div>
                  {humanDecision ? (
                    <div className="flex items-end">
                      <Badge variant={humanDecisionBadgeVariant[humanDecision]}>
                        {humanDecisionDisplay[humanDecision]}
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
                    disabled={decisionSubmitting}
                  />
                </div>

                <Button
                  type="button"
                  size="md"
                  className="mt-4"
                  disabled={!humanDecision || decisionSubmitting}
                  onClick={() => void handleSaveDecision()}
                >
                  {decisionSubmitting ? "Saving..." : "Save Decision"}
                </Button>
              </div>
            </div>
          ) : activeTab === "competencies" ? (
            <div className="flex flex-col gap-6">
              {evaluation.competencies.length === 0 ? (
                <p className="text-sm text-muted">No competencies recorded.</p>
              ) : (
                evaluation.competencies.map((comp) => (
                  <div key={comp.name} className="rounded-lg border border-border p-4">
                    <div className="flex items-center justify-between">
                      <h3 className="font-semibold text-foreground">{comp.name}</h3>
                      {comp.score !== null ? (
                        <span className="text-lg font-semibold text-foreground">
                          {comp.score.toFixed(1)} / 10
                        </span>
                      ) : (
                        <Badge variant="neutral">Insufficient Evidence</Badge>
                      )}
                    </div>
                    {comp.evidence.length > 0 ? (
                      <ul className="mt-3 flex flex-col gap-2 text-sm text-muted">
                        {comp.evidence.map((item, i) => (
                          <li key={i} className="flex items-start gap-2">
                            <span className="mt-0.5 h-1.5 w-1.5 shrink-0 rounded-full bg-brand-600" />
                            {item}
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p className="mt-3 text-sm text-muted italic">No evidence recorded for this competency.</p>
                    )}
                  </div>
                ))
              )}
            </div>
          ) : activeTab === "transcript" ? (
            <div className="flex flex-col gap-4">
              <div className="rounded-lg border border-border bg-surface-muted p-4">
                <p className="text-sm text-muted">
                  Transcript is voice-only — audio recordings are not persisted. Only transcribed text is stored.
                </p>
              </div>
              {evaluation.answers.length === 0 ? (
                <p className="text-sm text-muted">No responses recorded.</p>
              ) : (
                evaluation.answers.map((answer, idx) => {
                  const question = evaluation.questions.find((q) => q.order === answer.questionOrder);
                  return (
                    <div key={idx} className="rounded-lg border border-border p-4">
                      <div className="flex items-start justify-between gap-4">
                        <div className="flex-1">
                          <h3 className="font-semibold text-foreground">
                            Q{answer.questionOrder}: {question?.prompt ?? "Unknown question"}
                          </h3>
                          <p className="mt-2 text-sm text-foreground">
                            {answer.answerText && answer.answerText.trim()
                              ? answer.answerText
                              : "(No response)"}
                          </p>
                          {answer.submittedAt ? (
                            <p className="mt-2 text-xs text-muted">
                              Submitted {new Date(answer.submittedAt).toLocaleString()}
                            </p>
                          ) : null}
                        </div>
                        <Badge variant={answer.inputMode === "VOICE" ? "success" : "neutral"}>
                          {answer.inputMode === "VOICE" ? "Voice (transcribed)" : "Typed"}
                        </Badge>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          ) : activeTab === "notes" ? (
            <div className="flex flex-col gap-6">
              <div className="rounded-lg border border-border p-4">
                <h2 className="text-sm font-semibold text-foreground">Add a recruiter note</h2>
                {noteError ? (
                  <div className="mt-3">
                    <FormStatusBanner variant="error" message={noteError} />
                  </div>
                ) : null}
                <div className="mt-4">
                  <Label htmlFor="newNote">Your note</Label>
                  <Textarea
                    id="newNote"
                    rows={3}
                    value={newNote}
                    onChange={(event) => setNewNote(event.target.value)}
                    placeholder="Share observations, feedback, or next steps..."
                    disabled={noteSubmitting}
                  />
                </div>
                <Button
                  type="button"
                  size="md"
                  className="mt-3"
                  disabled={!newNote.trim() || noteSubmitting}
                  onClick={() => void handleAddNote()}
                >
                  {noteSubmitting ? "Adding..." : "Add Note"}
                </Button>
              </div>
            </div>
          ) : null}
        </div>
      </Card>
    </div>
  );
}
