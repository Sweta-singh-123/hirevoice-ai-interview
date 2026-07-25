/**
 * Single source of truth for permission key strings. Every server action,
 * the seed script, and every test that needs a permission key imports from
 * here instead of writing the string literal — a typo in a raw string would
 * silently create a permission nothing ever checks, or fail a check nothing
 * ever grants.
 *
 * Some keys (JOB_UPDATE, INTERVIEW_REVIEW, USER_MANAGE, AUDIT_VIEW) aren't
 * wired to a server action yet — no update/review/admin UI exists this
 * phase — but are defined and seeded now so the permission taxonomy is
 * complete and roles can be modeled correctly ahead of that work.
 */
export const PERMISSIONS = {
  JOB_CREATE: "job:create",
  JOB_UPDATE: "job:update",
  JOB_VIEW: "job:view",
  CANDIDATE_CREATE: "candidate:create",
  CANDIDATE_VIEW: "candidate:view",
  INTERVIEW_SCHEDULE: "interview:schedule",
  INTERVIEW_VIEW: "interview:view",
  INTERVIEW_REVIEW: "interview:review",
  DECISION_SAVE: "decision:save",
  NOTE_SAVE: "note:save",
  USER_MANAGE: "user:manage",
  AUDIT_VIEW: "audit:view",
} as const;

export type PermissionKey = (typeof PERMISSIONS)[keyof typeof PERMISSIONS];

export const ALL_PERMISSIONS: PermissionKey[] = Object.values(PERMISSIONS);

export type RoleName = "Recruiter" | "Interviewer" | "Hiring Manager" | "HR Admin" | "HR";

/**
 * Standard role -> permission-set definitions, seeded by prisma/seed.ts and
 * reused directly by tests so role behavior and its test coverage can never
 * drift apart.
 */
export const ROLE_PERMISSIONS: Record<RoleName, PermissionKey[]> = {
  Recruiter: [
    PERMISSIONS.JOB_CREATE,
    PERMISSIONS.JOB_VIEW,
    PERMISSIONS.CANDIDATE_CREATE,
    PERMISSIONS.CANDIDATE_VIEW,
    PERMISSIONS.INTERVIEW_SCHEDULE,
    PERMISSIONS.INTERVIEW_VIEW,
    PERMISSIONS.NOTE_SAVE,
    PERMISSIONS.DECISION_SAVE,
  ],
  Interviewer: [
    PERMISSIONS.JOB_VIEW,
    PERMISSIONS.CANDIDATE_VIEW,
    PERMISSIONS.INTERVIEW_VIEW,
    PERMISSIONS.INTERVIEW_REVIEW,
    PERMISSIONS.NOTE_SAVE,
  ],
  "Hiring Manager": [
    PERMISSIONS.JOB_VIEW,
    PERMISSIONS.CANDIDATE_VIEW,
    PERMISSIONS.INTERVIEW_VIEW,
    PERMISSIONS.INTERVIEW_REVIEW,
    PERMISSIONS.NOTE_SAVE,
    PERMISSIONS.DECISION_SAVE,
  ],
  "HR Admin": ALL_PERMISSIONS,
  // Scoped staff role assignable via Staff Management: candidate-facing HR
  // work (viewing/adding candidates, seeing jobs/interviews, leaving notes)
  // without job creation or hiring-decision authority.
  HR: [
    PERMISSIONS.JOB_VIEW,
    PERMISSIONS.CANDIDATE_VIEW,
    PERMISSIONS.CANDIDATE_CREATE,
    PERMISSIONS.INTERVIEW_VIEW,
    PERMISSIONS.NOTE_SAVE,
  ],
};
