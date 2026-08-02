"use client";

import { useState } from "react";
import { Badge } from "@/components/ui/Badge";
import type { BadgeVariant } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { Label } from "@/components/ui/Label";
import { CopyUidButton } from "@/components/dashboard/CopyUidButton";
import { FormStatusBanner } from "@/components/dashboard/FormStatusBanner";
import { rescheduleInterview, resendInvitation } from "@/server/actions/interviews";
import type { Candidate, Interview, InterviewStatus, Job } from "@/lib/mock-data";
import type { InterviewReport } from "@/lib/mock-reports";
import type { TimelineEvent } from "@/lib/timelines";

const statusVariant: Record<InterviewStatus, BadgeVariant> = {
  "Not Scheduled": "neutral",
  Scheduled: "warning",
  "In Progress": "brand",
  Completed: "success",
  Cancelled: "dark",
  Expired: "dark",
};

type InterviewDetailClientProps = {
  interview: Interview;
  candidate: Candidate;
  job: Job;
  report?: InterviewReport;
  timeline: TimelineEvent[];
};

export function InterviewDetailClient({
  interview,
  candidate,
  job,
  report,
  timeline,
}: InterviewDetailClientProps) {
  const [status, setStatus] = useState<InterviewStatus>(interview.status);
  const [showReschedule, setShowReschedule] = useState(false);
  const [showCancelConfirm, setShowCancelConfirm] = useState(false);
  const [newDate, setNewDate] = useState("");
  const [newTime, setNewTime] = useState("");
  const [rescheduleMessage, setRescheduleMessage] = useState<string | null>(null);
  const [cancelMessage, setCancelMessage] = useState<string | null>(null);
  const [invitationMessage, setInvitationMessage] = useState<string | null>(null);
  const [isSendingInvitation, setIsSendingInvitation] = useState(false);

  const canReschedule = status === "Scheduled";
  const canCancel = status === "Scheduled" || status === "In Progress";

  const questionsTotal = 6;
  const questionsCompleted = report?.questionsAndAnswers.length ?? 0;
  const candidateProgress =
    status === "Scheduled" || status === "Not Scheduled"
      ? "Not yet started"
      : `${questionsCompleted} of ${questionsTotal} questions`;

  const [isRescheduling, setIsRescheduling] = useState(false);

  const handleSendInvitation = async () => {
    setIsSendingInvitation(true);
    try {
      const result = await resendInvitation(interview.id);
      if (result.ok) {
        setInvitationMessage("Invitation email sent successfully!");
      } else {
        setInvitationMessage(`Error: ${result.error}`);
      }
    } catch (error) {
      setInvitationMessage(
        `Error sending invitation: ${error instanceof Error ? error.message : String(error)}`
      );
    } finally {
      setIsSendingInvitation(false);
    }
  };

  const handleConfirmReschedule = async () => {
    if (!newDate || !newTime) return;

    setIsRescheduling(true);
    try {
      const [year, month, day] = newDate.split("-");
      const [hours, minutes] = newTime.split(":");
      const newScheduledAt = new Date(
        parseInt(year),
        parseInt(month) - 1,
        parseInt(day),
        parseInt(hours),
        parseInt(minutes)
      );

      const result = await rescheduleInterview({
        interviewId: interview.id,
        newScheduledAt,
      });

      if (result.ok) {
        setRescheduleMessage(
          `Interview rescheduled to ${newDate} at ${newTime}. Invitation email sent.`,
        );
        setNewDate("");
        setNewTime("");
      } else {
        setRescheduleMessage(`Error: ${result.error}`);
      }
    } catch (error) {
      setRescheduleMessage(`Error rescheduling interview: ${error instanceof Error ? error.message : String(error)}`);
    } finally {
      setIsRescheduling(false);
      setShowReschedule(false);
    }
  };

  const handleConfirmCancel = () => {
    setStatus("Cancelled");
    setCancelMessage("This interview has been marked as cancelled (mock only).");
    setShowCancelConfirm(false);
  };

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">
            {interview.type} Interview
          </h1>
          <p className="mt-1 text-sm text-muted">
            {candidate.name} · {job.title}
          </p>
        </div>
        <Badge variant={statusVariant[status]}>{status}</Badge>
      </div>

      {rescheduleMessage ? <FormStatusBanner variant="success" message={rescheduleMessage} /> : null}
      {cancelMessage ? <FormStatusBanner variant="error" message={cancelMessage} /> : null}
      {invitationMessage ? (
        <FormStatusBanner
          variant={invitationMessage.includes("Error") ? "error" : "success"}
          message={invitationMessage}
        />
      ) : null}

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="bg-white lg:col-span-2">
          <h2 className="mb-4 text-sm font-semibold text-foreground">Interview overview</h2>
          <dl className="grid gap-4 sm:grid-cols-2">
            <div>
              <dt className="text-xs font-medium uppercase tracking-wide text-muted">
                Interview UID
              </dt>
              <dd className="mt-1 font-mono text-sm font-semibold text-foreground">
                {interview.uid}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-medium uppercase tracking-wide text-muted">Schedule</dt>
              <dd className="mt-1 text-sm text-foreground">
                {interview.date} · {interview.time}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-medium uppercase tracking-wide text-muted">
                Interview type
              </dt>
              <dd className="mt-1 text-sm text-foreground">{interview.type}</dd>
            </div>
            <div>
              <dt className="text-xs font-medium uppercase tracking-wide text-muted">Recruiter</dt>
              <dd className="mt-1 text-sm text-foreground">{interview.recruiter}</dd>
            </div>
            <div>
              <dt className="text-xs font-medium uppercase tracking-wide text-muted">
                Invitation status
              </dt>
              <dd className="mt-1 text-sm text-foreground">{interview.invitationStatus}</dd>
            </div>
            <div>
              <dt className="text-xs font-medium uppercase tracking-wide text-muted">
                Candidate progress
              </dt>
              <dd className="mt-1 text-sm text-foreground">{candidateProgress}</dd>
            </div>
            <div>
              <dt className="text-xs font-medium uppercase tracking-wide text-muted">
                Device check status
              </dt>
              <dd className="mt-1 text-sm text-foreground">{interview.deviceCheckStatus}</dd>
            </div>
            <div>
              <dt className="text-xs font-medium uppercase tracking-wide text-muted">
                Transcript availability
              </dt>
              <dd className="mt-1 text-sm text-foreground">
                {report && report.transcript.length > 0 ? "Available" : "Not available"}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-medium uppercase tracking-wide text-muted">
                Report availability
              </dt>
              <dd className="mt-1 text-sm text-foreground">{report ? "Available" : "Not available"}</dd>
            </div>
          </dl>
        </Card>

        <div className="flex flex-col gap-4">
          <Card className="bg-white">
            <h2 className="mb-3 text-sm font-semibold text-foreground">Candidate</h2>
            <p className="text-sm font-medium text-foreground">{candidate.name}</p>
            <p className="mt-1 text-sm text-muted">{candidate.email}</p>
            <p className="text-sm text-muted">{candidate.phone}</p>
            <p className="mt-2 text-sm text-muted">{candidate.location}</p>
          </Card>

          <Card className="bg-white">
            <h2 className="mb-3 text-sm font-semibold text-foreground">Job</h2>
            <p className="text-sm font-medium text-foreground">{job.title}</p>
            <p className="mt-1 text-sm text-muted">{job.department}</p>
            <p className="text-sm text-muted">{job.location}</p>
          </Card>
        </div>
      </div>

      <Card className="bg-white">
        <h2 className="mb-4 text-sm font-semibold text-foreground">Actions</h2>
        <div className="flex flex-wrap gap-3">
          {report ? (
            <Button href={`/dashboard/reports/${report.id}`} variant="primary" size="sm">
              View Report
            </Button>
          ) : (
            <Button type="button" variant="secondary" size="sm" disabled>
              Report not available yet
            </Button>
          )}
          <Button
            type="button"
            variant="secondary"
            size="sm"
            disabled={isSendingInvitation}
            onClick={handleSendInvitation}
          >
            {isSendingInvitation ? "Sending..." : "Send Invitation"}
          </Button>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            disabled={!canReschedule}
            onClick={() => setShowReschedule((v) => !v)}
          >
            Reschedule
          </Button>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            disabled={!canCancel}
            onClick={() => setShowCancelConfirm(true)}
          >
            Cancel
          </Button>
          <CopyUidButton value={interview.uid} />
        </div>

        {showReschedule ? (
          <div className="mt-4 rounded-lg border border-border p-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <Label htmlFor="newDate">New date</Label>
                <Input
                  id="newDate"
                  type="date"
                  value={newDate}
                  onChange={(event) => setNewDate(event.target.value)}
                />
              </div>
              <div>
                <Label htmlFor="newTime">New time</Label>
                <Input
                  id="newTime"
                  type="time"
                  value={newTime}
                  onChange={(event) => setNewTime(event.target.value)}
                />
              </div>
            </div>
            <div className="mt-4 flex gap-3">
              <Button variant="secondary" size="sm" onClick={() => setShowReschedule(false)} disabled={isRescheduling}>
                Cancel
              </Button>
              <Button
                variant="primary"
                size="sm"
                disabled={!newDate || !newTime || isRescheduling}
                onClick={handleConfirmReschedule}
              >
                {isRescheduling ? "Rescheduling..." : "Confirm new schedule"}
              </Button>
            </div>
          </div>
        ) : null}

        {showCancelConfirm ? (
          <div className="mt-4 rounded-lg border border-border p-4">
            <p className="text-sm font-medium text-foreground">Cancel this interview?</p>
            <p className="mt-1 text-sm text-muted">The candidate will need to be rescheduled.</p>
            <div className="mt-4 flex gap-3">
              <Button variant="secondary" size="sm" onClick={() => setShowCancelConfirm(false)}>
                Keep interview
              </Button>
              <Button variant="primary" size="sm" onClick={handleConfirmCancel}>
                Cancel interview
              </Button>
            </div>
          </div>
        ) : null}
      </Card>

      <Card className="bg-white">
        <h2 className="mb-4 text-sm font-semibold text-foreground">Timeline of events</h2>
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
