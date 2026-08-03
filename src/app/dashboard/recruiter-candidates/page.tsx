import type { Metadata } from "next";
import { Card } from "@/components/ui/Card";
import { PageHeader } from "@/components/dashboard/PageHeader";
import { RecruiterDashboard } from "@/components/recruiter/RecruiterDashboard";
import { getJobs } from "@/server/data/jobs";
import { getRecruiterCandidatesForJob } from "@/server/data/recruiter-candidates";
import { getDashboardStatistics } from "@/server/data/statistics";
import { siteConfig } from "@/config/site";

export const metadata: Metadata = {
  title: `Recruiter Dashboard | ${siteConfig.fullName}`,
  description: "Compare, rank, and manage candidates efficiently.",
};

export const dynamic = "force-dynamic";

type PageProps = {
  searchParams: Promise<{
    jobId?: string;
    search?: string;
    interviewStatus?: string;
    sort?: string;
    order?: "asc" | "desc";
  }>;
};

export default async function RecruiterCandidatesPage({ searchParams }: PageProps) {
  const params = await searchParams;
  const jobs = await getJobs();

  if (!params.jobId && jobs.length === 0) {
    return (
      <div className="flex flex-col gap-6">
        <PageHeader
          title="Recruiter Dashboard"
          description="Select a job to view and manage candidates."
        />
        <Card className="text-center py-12 text-muted">
          No jobs available. Create a job to get started.
        </Card>
      </div>
    );
  }

  const currentJobId = params.jobId || jobs[0]?.id;
  if (!currentJobId) {
    return (
      <div className="flex flex-col gap-6">
        <PageHeader title="Recruiter Dashboard" description="Unable to load data." />
      </div>
    );
  }

  const [statistics, { candidates }] = await Promise.all([
    getDashboardStatistics(currentJobId),
    getRecruiterCandidatesForJob(currentJobId, {
      search: params.search,
      filters: {
        interviewStatus: params.interviewStatus ? [params.interviewStatus] : undefined,
      },
      sortBy: params.sort || "updatedAt",
      sortOrder: (params.order as "asc" | "desc") || "desc",
    }),
  ]);

  const statCards = [
    { label: "Total Candidates", value: statistics.totalCandidates },
    { label: "Scheduled", value: statistics.interviewsScheduled },
    { label: "Completed", value: statistics.interviewsCompleted },
    { label: "Pending Evaluations", value: statistics.pendingEvaluations },
    { label: "Average Score", value: statistics.averageScore.toFixed(1) },
    { label: "Recommended", value: statistics.recommendedCount },
    { label: "Shortlisted", value: statistics.shortlistedCount },
    { label: "Rejected", value: statistics.rejectedCount },
  ];

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Recruiter Dashboard"
        description={`Managing candidates for ${jobs.find((j) => j.id === currentJobId)?.title || "Unknown Job"}`}
      />

      {/* Summary Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        {statCards.map((stat) => (
          <Card key={stat.label} className="p-4 text-center">
            <div className="text-2xl font-bold text-foreground">{stat.value}</div>
            <div className="text-xs text-muted mt-1">{stat.label}</div>
          </Card>
        ))}
      </div>

      {/* Candidate Dashboard */}
      <RecruiterDashboard candidates={candidates} jobId={currentJobId} />

      {/* AI Ranking Disclaimer */}
      <div className="text-xs text-muted bg-yellow-50 dark:bg-yellow-950 border border-yellow-200 dark:border-yellow-700 rounded p-3">
        <strong>Note:</strong> AI recommendations assist recruiters but do not replace human hiring decisions.
      </div>
    </div>
  );
}
