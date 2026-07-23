import type {
  CandidateStage,
  EmploymentType,
  ExperienceLevel,
  InterviewStatus,
  InterviewType,
  InvitationStatus,
  JobStatus,
  WorkArrangement,
} from "@/lib/mock-data";

export const JOB_STATUS_MAP: Record<string, JobStatus> = {
  OPEN: "Open",
  DRAFT: "Draft",
  ON_HOLD: "On Hold",
  CLOSED: "Closed",
};

export const EMPLOYMENT_TYPE_MAP: Record<string, EmploymentType> = {
  FULL_TIME: "Full-time",
  PART_TIME: "Part-time",
  CONTRACT: "Contract",
  INTERNSHIP: "Internship",
};

export const WORK_ARRANGEMENT_MAP: Record<string, WorkArrangement> = {
  REMOTE: "Remote",
  HYBRID: "Hybrid",
  ON_SITE: "On-site",
};

export const EXPERIENCE_LEVEL_MAP: Record<string, ExperienceLevel> = {
  ENTRY_LEVEL: "Entry-level",
  MID_LEVEL: "Mid-level",
  SENIOR: "Senior",
  LEAD_PRINCIPAL: "Lead / Principal",
};

export const CANDIDATE_STAGE_MAP: Record<string, CandidateStage> = {
  APPLIED: "Applied",
  SCREENING: "Screening",
  INTERVIEW: "Interview",
  OFFER: "Offer",
  HIRED: "Hired",
  REJECTED: "Rejected",
};

export const INTERVIEW_STATUS_MAP: Record<string, InterviewStatus> = {
  NOT_SCHEDULED: "Not Scheduled",
  SCHEDULED: "Scheduled",
  IN_PROGRESS: "In Progress",
  COMPLETED: "Completed",
  CANCELLED: "Cancelled",
  EXPIRED: "Expired",
};

export const INTERVIEW_TYPE_MAP: Record<string, InterviewType> = {
  HR_SCREENING: "HR Screening",
  TECHNICAL: "Technical",
  SYSTEM_DESIGN: "System Design",
  BEHAVIORAL: "Behavioral",
  FINAL_ROUND: "Final Round",
};

// The DB's Invitation.status has 5 states (PENDING/SENT/OPENED/EXPIRED/
// REVOKED); the existing mock UI type only models 3. EXPIRED/REVOKED map to
// "Sent" (closest available) rather than "Not Sent", since an expired or
// revoked invitation was, in fact, sent — a known display simplification.
export const INVITATION_STATUS_MAP: Record<string, InvitationStatus> = {
  PENDING: "Not Sent",
  SENT: "Sent",
  OPENED: "Opened",
  EXPIRED: "Sent",
  REVOKED: "Sent",
};

export function formatDisplayDate(date: Date): string {
  return date.toLocaleDateString("en-US", { month: "short", day: "2-digit", year: "numeric" });
}
