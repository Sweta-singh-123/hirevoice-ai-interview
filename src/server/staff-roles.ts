/**
 * Curated role choices for the Staff Management UI/API — a deliberate subset
 * of the full Role table (see src/server/permission-map.ts), which also has
 * "Interviewer" and "Hiring Manager" for other assignment flows (e.g. Job
 * ownership) that this feature doesn't touch. No `server-only` import: this
 * is imported from both client components (role dropdowns) and server
 * validation/actions, so it must stay free of server-only dependencies.
 */
export const STAFF_ROLE_OPTIONS = [
  { value: "HR Admin", label: "Admin" },
  { value: "Recruiter", label: "Recruiter" },
  { value: "HR", label: "HR" },
] as const;

export type StaffRoleName = (typeof STAFF_ROLE_OPTIONS)[number]["value"];

export const STAFF_ROLE_VALUES = STAFF_ROLE_OPTIONS.map((option) => option.value) as [
  StaffRoleName,
  ...StaffRoleName[],
];

export function staffRoleLabel(roleName: string): string {
  return STAFF_ROLE_OPTIONS.find((option) => option.value === roleName)?.label ?? roleName;
}
