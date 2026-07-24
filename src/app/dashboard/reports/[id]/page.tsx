import type { Metadata } from "next";
import Link from "next/link";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { ReportDetailClient } from "@/components/reports/ReportDetailClient";
import { candidates, interviews, jobs } from "@/lib/mock-data";
import { getReportById } from "@/lib/mock-reports";
import { siteConfig } from "@/config/site";

export const metadata: Metadata = {
  title: `Interview Report | ${siteConfig.fullName}`,
  description: "Detailed AI evidence report for a completed interview.",
};

// Currently reads static mock data (see known gaps in the hardening
// report), but forced dynamic now so this page never gets frozen into a
// stale build-time snapshot once it's wired to live report data.
export const dynamic = "force-dynamic";

type PageProps = {
  params: Promise<{ id: string }>;
};

export default async function ReportDetailPage({ params }: PageProps) {
  const { id } = await params;
  const report = getReportById(id);
  const interview = report ? interviews.find((entry) => entry.id === report.interviewId) : undefined;
  const candidate = report ? candidates.find((entry) => entry.id === report.candidateId) : undefined;
  const job = report ? jobs.find((entry) => entry.id === report.jobId) : undefined;

  if (!report || !interview || !candidate || !job) {
    return (
      <div className="flex flex-1 items-center justify-center py-16">
        <Card className="w-full max-w-md bg-white text-center">
          <h1 className="text-xl font-semibold text-foreground">Report not found</h1>
          <p className="mt-2 text-sm text-muted">
            This report may have been removed, or the link may be incorrect.
          </p>
          <Button href={siteConfig.reportsHref} variant="secondary" size="md" className="mt-6">
            Back to Reports
          </Button>
        </Card>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <Link
        href={siteConfig.reportsHref}
        className="text-sm font-medium text-muted hover:text-foreground"
      >
        ← Back to Reports
      </Link>
      <ReportDetailClient report={report} interview={interview} candidate={candidate} job={job} />
    </div>
  );
}
