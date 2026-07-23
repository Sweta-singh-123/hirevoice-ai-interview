/**
 * Maps the existing mock UI's display strings (e.g. "Full-time") to the
 * Prisma schema's enum values (e.g. "FULL_TIME"), for forms that now submit
 * to real server actions. Kept separate from src/server/data/enum-maps.ts
 * (which maps the other direction, for reads) since this file has no
 * "server-only" import and needs to be safely importable from client forms.
 */

export const EMPLOYMENT_TYPE_TO_ENUM: Record<string, string> = {
  "Full-time": "FULL_TIME",
  "Part-time": "PART_TIME",
  Contract: "CONTRACT",
  Internship: "INTERNSHIP",
};

export const WORK_ARRANGEMENT_TO_ENUM: Record<string, string> = {
  Remote: "REMOTE",
  Hybrid: "HYBRID",
  "On-site": "ON_SITE",
};

export const EXPERIENCE_LEVEL_TO_ENUM: Record<string, string> = {
  "Entry-level": "ENTRY_LEVEL",
  "Mid-level": "MID_LEVEL",
  Senior: "SENIOR",
  "Lead / Principal": "LEAD_PRINCIPAL",
};

export const JOB_STATUS_TO_ENUM: Record<string, string> = {
  Open: "OPEN",
  Draft: "DRAFT",
  "On Hold": "ON_HOLD",
  Closed: "CLOSED",
};

export const INTERVIEW_TYPE_TO_ENUM: Record<string, string> = {
  "HR Screening": "HR_SCREENING",
  Technical: "TECHNICAL",
  "System Design": "SYSTEM_DESIGN",
  Behavioral: "BEHAVIORAL",
  "Final Round": "FINAL_ROUND",
};

export const CANDIDATE_STAGE_TO_ENUM: Record<string, string> = {
  Applied: "APPLIED",
  Screening: "SCREENING",
  Interview: "INTERVIEW",
  Offer: "OFFER",
  Hired: "HIRED",
  Rejected: "REJECTED",
};

export const INTERVIEW_STATUS_TO_ENUM: Record<string, string> = {
  "Not Scheduled": "NOT_SCHEDULED",
  Scheduled: "SCHEDULED",
  "In Progress": "IN_PROGRESS",
  Completed: "COMPLETED",
  Cancelled: "CANCELLED",
  Expired: "EXPIRED",
};

export const INVITATION_STATUS_TO_ENUM: Record<string, string> = {
  "Not Sent": "PENDING",
  Sent: "SENT",
  Opened: "OPENED",
};

export const AI_RECOMMENDATION_TO_ENUM: Record<string, string> = {
  "Strongly Recommended for Human Review": "STRONGLY_RECOMMENDED_FOR_HUMAN_REVIEW",
  "Recommended for Human Review": "RECOMMENDED_FOR_HUMAN_REVIEW",
  "Additional Review Required": "ADDITIONAL_REVIEW_REQUIRED",
  "Insufficient Evidence": "INSUFFICIENT_EVIDENCE",
  "Interview Incomplete": "INTERVIEW_INCOMPLETE",
};

export const HUMAN_REVIEW_STATUS_TO_ENUM: Record<string, string> = {
  "Pending Review": "PENDING_REVIEW",
  "In Review": "IN_REVIEW",
  Reviewed: "REVIEWED",
};

export const HUMAN_DECISION_TO_ENUM: Record<string, string> = {
  "Advance to Next Round": "ADVANCE_TO_NEXT_ROUND",
  Hold: "HOLD",
  "Request Additional Assessment": "REQUEST_ADDITIONAL_ASSESSMENT",
  "Not Selected": "NOT_SELECTED",
  Hired: "HIRED",
};
