import type { Metadata } from "next";
import Link from "next/link";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { InterviewDetailClient } from "@/components/interviews/InterviewDetailClient";
import { candidates, interviews, jobs } from "@/lib/mock-data";
import { getReportByInterviewId } from "@/lib/mock-reports";
import { getInterviewTimeline } from "@/lib/timelines";
import { siteConfig } from "@/config/site";

export const metadata: Metadata = {
  title: `Interview | ${siteConfig.fullName}`,
  description: "Interview overview, schedule, and status.",
};

// Currently reads static mock data (see known gaps in the hardening
// report), but forced dynamic now so this page never gets frozen into a
// stale build-time snapshot once it's wired to live, per-interview data.
export const dynamic = "force-dynamic";

type PageProps = {
  params: Promise<{ id: string }>;
};

export default async function InterviewDetailPage({ params }: PageProps) {
  const { id } = await params;
  const interview = interviews.find((entry) => entry.id === id);
  const candidate = interview ? candidates.find((entry) => entry.id === interview.candidateId) : undefined;
  const job = interview ? jobs.find((entry) => entry.id === interview.jobId) : undefined;

  if (!interview || !candidate || !job) {
    return (
      <div className="flex flex-1 items-center justify-center py-16">
        <Card className="w-full max-w-md bg-white text-center">
          <h1 className="text-xl font-semibold text-foreground">Interview not found</h1>
          <p className="mt-2 text-sm text-muted">
            This interview may have been removed, or the link may be incorrect.
          </p>
          <Button href={siteConfig.interviewsHref} variant="secondary" size="md" className="mt-6">
            Back to Interviews
          </Button>
        </Card>
      </div>
    );
  }

  const report = getReportByInterviewId(interview.id);
  const timeline = getInterviewTimeline(interview, report);

  return (
    <div className="flex flex-col gap-4">
      <Link
        href={siteConfig.interviewsHref}
        className="text-sm font-medium text-muted hover:text-foreground"
      >
        ← Back to Interviews
      </Link>
      <InterviewDetailClient
        interview={interview}
        candidate={candidate}
        job={job}
        report={report}
        timeline={timeline}
      />
    </div>
  );
}
