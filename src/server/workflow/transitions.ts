import "server-only";

import type { CandidateStage, CandidateVisibleStatus } from "@/generated/prisma/client";

/**
 * Workflow state machine rules for hiring pipeline.
 *
 * Internal stages track recruiter workflow (APPLIED → SCREENING → INTERVIEW → OFFER → HIRED).
 * Candidate-visible statuses are explicitly published by recruiters (APPLICATION_RECEIVED → UNDER_REVIEW → ...).
 *
 * Key principle: AI decisions are advisory only. Recruiters make final decisions.
 * Transitions are validated server-side; client must not be trusted for state progression.
 */

export const INTERNAL_STAGES = [
  "APPLIED",
  "SCREENING",
  "INTERVIEW",
  "OFFER",
  "HIRED",
  "REJECTED",
] as const;

export const CANDIDATE_VISIBLE_STATUSES = [
  "APPLICATION_RECEIVED",
  "UNDER_REVIEW",
  "INTERVIEW_SCHEDULED",
  "INTERVIEW_COMPLETED",
  "SELECTED_FOR_NEXT_ROUND",
  "OFFER_IN_PROGRESS",
  "OFFER_SENT",
  "HIRED",
  "NOT_SELECTED",
  "WITHDRAWN",
] as const;

/**
 * Allowed internal stage transitions for recruiter workflow.
 * Transitions are uni-directional forward except for explicit overrides.
 */
export const INTERNAL_TRANSITIONS: Record<CandidateStage, CandidateStage[]> = {
  APPLIED: ["SCREENING", "REJECTED"],
  SCREENING: ["INTERVIEW", "REJECTED"],
  INTERVIEW: ["OFFER", "REJECTED"],
  OFFER: ["HIRED", "REJECTED"],
  HIRED: [], // Terminal state
  REJECTED: ["APPLIED"], // Only HR Admin can reopen via override
};

/**
 * Allowed candidate-visible status transitions.
 * These are published independently from internal stages.
 */
export const CANDIDATE_VISIBLE_TRANSITIONS: Record<
  CandidateVisibleStatus,
  CandidateVisibleStatus[]
> = {
  APPLICATION_RECEIVED: ["UNDER_REVIEW", "NOT_SELECTED", "WITHDRAWN"],
  UNDER_REVIEW: [
    "INTERVIEW_SCHEDULED",
    "SELECTED_FOR_NEXT_ROUND",
    "NOT_SELECTED",
    "WITHDRAWN",
  ],
  INTERVIEW_SCHEDULED: [
    "INTERVIEW_COMPLETED",
    "NOT_SELECTED",
    "WITHDRAWN",
  ],
  INTERVIEW_COMPLETED: [
    "SELECTED_FOR_NEXT_ROUND",
    "OFFER_IN_PROGRESS",
    "NOT_SELECTED",
    "WITHDRAWN",
  ],
  SELECTED_FOR_NEXT_ROUND: [
    "INTERVIEW_SCHEDULED",
    "NOT_SELECTED",
    "WITHDRAWN",
  ],
  OFFER_IN_PROGRESS: ["OFFER_SENT", "NOT_SELECTED", "WITHDRAWN"],
  OFFER_SENT: ["HIRED", "NOT_SELECTED", "WITHDRAWN"],
  HIRED: ["WITHDRAWN"], // Limited terminal state
  NOT_SELECTED: ["WITHDRAWN"], // Terminal: closed loop
  WITHDRAWN: [], // Terminal: closed loop
};

/**
 * Validate internal stage transition.
 * Returns error message if invalid, null if valid.
 */
export function validateInternalTransition(
  from: CandidateStage,
  to: CandidateStage,
  isOverride: boolean = false
): string | null {
  if (!INTERNAL_TRANSITIONS[from]) {
    return `Invalid current stage: ${from}`;
  }

  const allowed = INTERNAL_TRANSITIONS[from];

  if (allowed.includes(to)) {
    return null;
  }

  // Override path: HR Admin can reopen rejected candidates
  if (from === "REJECTED" && to === "APPLIED" && isOverride) {
    return null;
  }

  return `Cannot transition from ${from} to ${to}. Allowed: ${allowed.join(", ")}`;
}

/**
 * Validate candidate-visible status transition.
 * Explicit publication is required; internal stage change doesn't auto-publish.
 */
export function validateCandidateStatusTransition(
  from: CandidateVisibleStatus | null,
  to: CandidateVisibleStatus
): string | null {
  if (from === null) {
    // First publication: any status allowed
    if (CANDIDATE_VISIBLE_STATUSES.includes(to)) {
      return null;
    }
    return `Invalid candidate status: ${to}`;
  }

  if (!CANDIDATE_VISIBLE_TRANSITIONS[from]) {
    return `Invalid current status: ${from}`;
  }

  const allowed = CANDIDATE_VISIBLE_TRANSITIONS[from];

  if (allowed.includes(to)) {
    return null;
  }

  return `Cannot transition from ${from} to ${to}. Allowed: ${allowed.join(", ")}`;
}

/**
 * Suggested candidate status for given internal stage (recruiter reference only).
 * Actual publication is manual; this is just guidance.
 */
export function suggestCandidateStatusForStage(
  stage: CandidateStage
): CandidateVisibleStatus | null {
  const suggestions: Record<CandidateStage, CandidateVisibleStatus | null> = {
    APPLIED: "APPLICATION_RECEIVED",
    SCREENING: "UNDER_REVIEW",
    INTERVIEW: "INTERVIEW_SCHEDULED",
    OFFER: "OFFER_IN_PROGRESS",
    HIRED: "HIRED",
    REJECTED: "NOT_SELECTED",
  };
  return suggestions[stage] ?? null;
}

/**
 * Check if a stage is terminal (cannot progress further without override).
 */
export function isTerminalStage(stage: CandidateStage): boolean {
  return stage === "HIRED" || stage === "REJECTED";
}

/**
 * Check if a candidate-visible status is terminal (end of journey).
 */
export function isTerminalCandidateStatus(
  status: CandidateVisibleStatus
): boolean {
  return status === "HIRED" || status === "NOT_SELECTED" || status === "WITHDRAWN";
}
