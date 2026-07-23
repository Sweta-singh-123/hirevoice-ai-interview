import type { Metadata } from "next";
import { Badge } from "@/components/ui/Badge";
import type { BadgeVariant } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { StatCard } from "@/components/dashboard/StatCard";
import { siteConfig } from "@/config/site";

export const metadata: Metadata = {
  title: `Dashboard | ${siteConfig.fullName}`,
  description: "Overview of interviews and candidate activity.",
};

// Consistent Next.js 16 strategy for every dashboard page: force dynamic
// rendering so a stale build-time snapshot is never served for data that
// can change per request (session-scoped, or read live from the database).
export const dynamic = "force-dynamic";

const stats = [
  { label: "Total Candidates", value: "248", change: "+12% this month" },
  { label: "Interviews Completed", value: "182", change: "+8% this month" },
  { label: "Pending Review", value: "14" },
  { label: "Average Score", value: "8.4 / 10" },
];

type InterviewStatus = "Completed" | "Pending" | "Draft";

const statusVariant: Record<InterviewStatus, BadgeVariant> = {
  Completed: "success",
  Pending: "warning",
  Draft: "neutral",
};

const recentInterviews: Array<{
  candidate: string;
  role: string;
  status: InterviewStatus;
  date: string;
  score: string;
}> = [
  { candidate: "Amara Chen", role: "Frontend Engineer", status: "Completed", date: "Jul 21, 2026", score: "9.1" },
  { candidate: "Diego Ramirez", role: "Product Designer", status: "Pending", date: "Jul 21, 2026", score: "—" },
  { candidate: "Priya Nair", role: "Backend Engineer", status: "Completed", date: "Jul 20, 2026", score: "8.6" },
  { candidate: "Jordan Blake", role: "Data Analyst", status: "Draft", date: "Jul 19, 2026", score: "—" },
  { candidate: "Sofia Marino", role: "Frontend Engineer", status: "Completed", date: "Jul 18, 2026", score: "7.8" },
];

const weeklyInterviews = [
  { label: "Mon", value: 40 },
  { label: "Tue", value: 65 },
  { label: "Wed", value: 50 },
  { label: "Thu", value: 80 },
  { label: "Fri", value: 60 },
  { label: "Sat", value: 25 },
  { label: "Sun", value: 15 },
];

export default function DashboardPage() {
  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">
            Overview
          </h1>
          <p className="mt-1 text-sm text-muted">
            Here&apos;s what&apos;s happening with your interviews.
          </p>
        </div>
        <Button
          href={siteConfig.newInterviewHref}
          variant="primary"
          size="sm"
          className="lg:hidden"
        >
          New Interview
        </Button>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {stats.map((stat) => (
          <StatCard key={stat.label} {...stat} />
        ))}
      </div>

      <Card className="bg-surface-muted">
        <div className="mb-6 flex items-center justify-between">
          <h2 className="text-sm font-semibold text-foreground">
            Interviews this week
          </h2>
          <span className="text-xs font-medium text-muted">Last 7 days</span>
        </div>
        <div className="flex h-40 items-end gap-3">
          {weeklyInterviews.map((day) => (
            <div key={day.label} className="flex flex-1 flex-col items-center gap-2">
              <div className="flex h-32 w-full items-end">
                <div
                  className="w-full rounded-t-md bg-brand-200 transition-all duration-200"
                  style={{ height: `${day.value}%` }}
                />
              </div>
              <span className="text-xs font-medium text-muted">{day.label}</span>
            </div>
          ))}
        </div>
      </Card>

      <Card className="bg-white p-0">
        <div className="flex items-center justify-between border-b border-border px-6 py-4">
          <h2 className="text-sm font-semibold text-foreground">
            Recent interviews
          </h2>
          <Button href={siteConfig.interviewsHref} variant="ghost" size="sm">
            View all
          </Button>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-border text-xs uppercase tracking-wide text-muted">
                <th className="px-6 py-3 font-medium">Candidate</th>
                <th className="px-6 py-3 font-medium">Role</th>
                <th className="px-6 py-3 font-medium">Status</th>
                <th className="px-6 py-3 font-medium">Date</th>
                <th className="px-6 py-3 font-medium">Score</th>
              </tr>
            </thead>
            <tbody>
              {recentInterviews.map((interview) => (
                <tr
                  key={interview.candidate}
                  className="border-b border-border last:border-0 hover:bg-surface-muted"
                >
                  <td className="px-6 py-4 font-medium text-foreground">
                    {interview.candidate}
                  </td>
                  <td className="px-6 py-4 text-muted">{interview.role}</td>
                  <td className="px-6 py-4">
                    <Badge variant={statusVariant[interview.status]}>
                      {interview.status}
                    </Badge>
                  </td>
                  <td className="px-6 py-4 text-muted">{interview.date}</td>
                  <td className="px-6 py-4 text-muted">{interview.score}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
