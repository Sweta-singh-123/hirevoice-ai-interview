"use client";

import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import type { CandidateStage, CandidateVisibleStatus } from "@/generated/prisma/client";
import { INTERNAL_TRANSITIONS, CANDIDATE_VISIBLE_TRANSITIONS } from "@/server/workflow/transitions";

interface WorkflowPanelProps {
  applicationId: string;
  currentStage: CandidateStage;
  currentVisibleStatus: CandidateVisibleStatus | null;
  candidateName: string;
  onStageChange?: (newStage: CandidateStage) => void;
  onStatusPublish?: (status: CandidateVisibleStatus, message?: string) => void;
  isLoading?: boolean;
}

export function WorkflowPanel({
  applicationId,
  currentStage,
  currentVisibleStatus,
  candidateName,
  onStageChange,
  onStatusPublish,
  isLoading = false,
}: WorkflowPanelProps) {
  const [showStatusPublish, setShowStatusPublish] = useState(false);
  const [pendingAction, setPendingAction] = useState<string | null>(null);

  const allowedInternalTransitions = INTERNAL_TRANSITIONS[currentStage] || [];
  const allowedStatusTransitions =
    currentVisibleStatus && CANDIDATE_VISIBLE_TRANSITIONS[currentVisibleStatus]
      ? CANDIDATE_VISIBLE_TRANSITIONS[currentVisibleStatus]
      : [];

  const stageLabels: { [K in CandidateStage]: string } = {
    APPLIED: "Applied",
    SCREENING: "Screening",
    INTERVIEW: "Interview",
    OFFER: "Offer",
    HIRED: "Hired",
    REJECTED: "Rejected",
  };

  const statusLabels: { [K in CandidateVisibleStatus]: string } = {
    APPLICATION_RECEIVED: "Application Received",
    UNDER_REVIEW: "Under Review",
    INTERVIEW_SCHEDULED: "Interview Scheduled",
    INTERVIEW_COMPLETED: "Interview Completed",
    SELECTED_FOR_NEXT_ROUND: "Selected for Next Round",
    OFFER_IN_PROGRESS: "Offer in Progress",
    OFFER_SENT: "Offer Sent",
    HIRED: "Hired",
    NOT_SELECTED: "Not Selected",
    WITHDRAWN: "Withdrawn",
  };

  const handleTransition = async (newStage: CandidateStage) => {
    setPendingAction(newStage);
    try {
      onStageChange?.(newStage);
    } finally {
      setPendingAction(null);
    }
  };

  return (
    <div className="flex flex-col gap-4">
      {/* Internal Stage Section */}
      <Card className="p-6">
        <h3 className="font-semibold mb-4 text-foreground">Internal Hiring Stage</h3>

        <div className="flex items-center gap-4 mb-6">
          <div className="flex-1">
            <div className="text-sm text-muted mb-1">Current Stage</div>
            <div className="text-lg font-bold text-foreground">
              {stageLabels[currentStage]}
            </div>
          </div>
          <div className="flex flex-col gap-2">
            {allowedInternalTransitions.map((stage) => (
              <Button
                key={stage}
                size="sm"
                onClick={() => handleTransition(stage)}
                disabled={isLoading || pendingAction === stage}
                className={
                  stage === "HIRED"
                    ? "bg-green-600 hover:bg-green-700 text-white"
                    : stage === "REJECTED"
                      ? "bg-red-600 hover:bg-red-700 text-white"
                      : ""
                }
              >
                {pendingAction === stage ? "..." : `Move to ${stageLabels[stage as CandidateStage]}`}
              </Button>
            ))}
          </div>
        </div>

        <div className="text-xs text-muted bg-blue-50 border border-blue-200 rounded p-2">
          💡 Internal stages drive recruiter workflow. Changes do not automatically notify candidates.
        </div>
      </Card>

      {/* Candidate-Visible Status Section */}
      <Card className="p-6 border-amber-200">
        <h3 className="font-semibold mb-4 text-foreground">Candidate-Visible Status</h3>

        <div className="flex items-center gap-4 mb-6">
          <div className="flex-1">
            <div className="text-sm text-muted mb-1">Current Status</div>
            <div className="text-lg font-bold text-foreground">
              {currentVisibleStatus
                ? statusLabels[currentVisibleStatus]
                : "Not Published"}
            </div>
          </div>
          {currentVisibleStatus && allowedStatusTransitions.length > 0 && (
            <Button
              size="sm"
              onClick={() => setShowStatusPublish(true)}
              disabled={isLoading}
              variant="outline"
              className="border-amber-300"
            >
              Update Status
            </Button>
          )}
        </div>

        <div className="text-xs text-muted bg-amber-50 border border-amber-200 rounded p-2">
          ⚠️ Candidate-visible status is published separately and notifies candidates. Confirmation required.
        </div>
      </Card>

      {/* Status Publish Modal */}
      {showStatusPublish && currentVisibleStatus && (
        <StatusPublishDialog
          currentStatus={currentVisibleStatus}
          allowedTransitions={allowedStatusTransitions}
          candidateName={candidateName}
          onPublish={(status, message) => {
            onStatusPublish?.(status, message);
            setShowStatusPublish(false);
          }}
          onCancel={() => setShowStatusPublish(false)}
        />
      )}
    </div>
  );
}

function StatusPublishDialog({
  currentStatus,
  allowedTransitions,
  candidateName,
  onPublish,
  onCancel,
}: {
  currentStatus: CandidateVisibleStatus;
  allowedTransitions: CandidateVisibleStatus[];
  candidateName: string;
  onPublish: (status: CandidateVisibleStatus, message?: string) => void;
  onCancel: () => void;
}) {
  const [selectedStatus, setSelectedStatus] = useState<CandidateVisibleStatus | null>(null);
  const [message, setMessage] = useState("");
  const [sendEmail, setSendEmail] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const statusLabels: Record<CandidateVisibleStatus, string> = {
    APPLICATION_RECEIVED: "Application Received",
    UNDER_REVIEW: "Under Review",
    INTERVIEW_SCHEDULED: "Interview Scheduled",
    INTERVIEW_COMPLETED: "Interview Completed",
    SELECTED_FOR_NEXT_ROUND: "Selected for Next Round",
    OFFER_IN_PROGRESS: "Offer in Progress",
    OFFER_SENT: "Offer Sent",
    HIRED: "Hired",
    NOT_SELECTED: "Not Selected",
    WITHDRAWN: "Withdrawn",
  };

  const handleSubmit = async () => {
    if (!selectedStatus) return;
    setIsSubmitting(true);
    try {
      onPublish(selectedStatus, message);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <Card className="max-w-md w-full p-6">
        <h3 className="text-lg font-semibold mb-4 text-foreground">Update Candidate Status</h3>

        <p className="text-sm text-muted mb-4">
          This update will be visible to {candidateName} and optionally sent via email.
        </p>

        {/* Status Selection */}
        <div className="mb-4">
          <label className="block text-sm font-medium mb-2">New Status</label>
          <div className="space-y-2">
            {allowedTransitions.map((status) => (
              <label key={status} className="flex items-center gap-2 cursor-pointer">
                <input
                  type="radio"
                  name="status"
                  value={status}
                  checked={selectedStatus === status}
                  onChange={() => setSelectedStatus(status)}
                  className="w-4 h-4"
                />
                <span className="text-sm">{statusLabels[status]}</span>
              </label>
            ))}
          </div>
        </div>

        {/* Optional Message */}
        <div className="mb-4">
          <label className="block text-sm font-medium mb-2">Optional Message</label>
          <textarea
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder="Share any relevant next steps or feedback..."
            maxLength={500}
            className="w-full p-2 border border-input rounded text-sm"
            rows={3}
          />
          <div className="text-xs text-muted mt-1">{message.length}/500 characters</div>
        </div>

        {/* Email Option */}
        <label className="flex items-center gap-2 mb-6 cursor-pointer">
          <input
            type="checkbox"
            checked={sendEmail}
            onChange={(e) => setSendEmail(e.target.checked)}
            className="w-4 h-4"
          />
          <span className="text-sm">Send notification email to candidate</span>
        </label>

        {/* Actions */}
        <div className="flex gap-2">
          <Button
            variant="outline"
            onClick={onCancel}
            disabled={isSubmitting}
            className="flex-1"
          >
            Cancel
          </Button>
          <Button
            onClick={handleSubmit}
            disabled={!selectedStatus || isSubmitting}
            className="flex-1 bg-blue-600 hover:bg-blue-700 text-white"
          >
            {isSubmitting ? "Publishing..." : "Publish Status"}
          </Button>
        </div>
      </Card>
    </div>
  );
}
