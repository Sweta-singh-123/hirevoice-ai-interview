export type NavLink = {
  label: string;
  href: string;
};

export const siteConfig = {
  name: "HireVoice",
  fullName: "HireVoice AI Interview Platform",
  description:
    "AI-powered interviews that help teams evaluate candidates faster, fairer, and at scale.",
  nav: [
    { label: "Platform", href: "/#platform" },
    { label: "How it works", href: "/#how-it-works" },
    { label: "For teams", href: "/#for-teams" },
  ] satisfies NavLink[],
  staffLoginHref: "/staff/login",
  candidateAccessHref: "/interview/access",
  dashboardHref: "/dashboard",
  jobsHref: "/dashboard/jobs",
  newJobHref: "/dashboard/jobs/new",
  candidatesHref: "/dashboard/candidates",
  newCandidateHref: "/dashboard/candidates/new",
  interviewsHref: "/dashboard/interviews",
  newInterviewHref: "/dashboard/interviews/new",
  reportsHref: "/dashboard/reports",
  staffHref: "/dashboard/staff",
};

export type SidebarLink = {
  label: string;
  href: string;
  disabled?: boolean;
  // If set, the link is only rendered when the signed-in user's session
  // permissions include this key — see DashboardShell.tsx. Real enforcement
  // still happens server-side (the page and every server action re-check
  // the permission themselves); this just keeps the entry out of the nav
  // for staff who can't use it.
  permission?: string;
};

export const dashboardNav: SidebarLink[] = [
  { label: "Dashboard", href: "/dashboard" },
  { label: "Jobs", href: "/dashboard/jobs" },
  { label: "Candidates", href: "/dashboard/candidates" },
  { label: "Interviews", href: "/dashboard/interviews" },
  { label: "Reports", href: "/dashboard/reports" },
  { label: "Staff", href: "/dashboard/staff", permission: "user:manage" },
  { label: "Analytics", href: "/dashboard/analytics", disabled: true },
  { label: "Settings", href: "/dashboard/settings", disabled: true },
];
