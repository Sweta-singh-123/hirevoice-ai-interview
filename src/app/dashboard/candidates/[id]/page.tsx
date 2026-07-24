import type { Metadata } from "next";
import Link from "next/link";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { CandidateDetailClient } from "@/components/candidates/CandidateDetailClient";
import { candidates, interviews, jobs } from "@/lib/mock-data";
import { getCandidateNotes, getReportsForCandidate } from "@/lib/mock-reports";
import { getCandidateTimeline } from "@/lib/timelines";
import { siteConfig } from "@/config/site";

export const metadata: Metadata = {
  title: `Candidate | ${siteConfig.fullName}`,
  description: "Candidate profile, interview history, and scorecards.",
};

// Currently reads static mock data (see known gaps in the hardening
// report), but forced dynamic now so this page never gets frozen into a
// stale build-time snapshot once it's wired to live, per-candidate data.
export const dynamic = "force-dynamic";

type PageProps = {
  params: Promise<{ id: string }>;
};

export default async function CandidateDetailPage({ params }: PageProps) {
  const { id } = await params;
  const candidate = candidates.find((entry) => entry.id === id);
  const job = candidate ? jobs.find((entry) => entry.id === candidate.jobId) : undefined;

  if (!candidate || !job) {
    return (
      <div className="flex flex-1 items-center justify-center py-16">
        <Card className="w-full max-w-md bg-white text-center">
          <h1 className="text-xl font-semibold text-foreground">Candidate not found</h1>
          <p className="mt-2 text-sm text-muted">
            This candidate may have been removed, or the link may be incorrect.
          </p>
          <Button href={siteConfig.candidatesHref} variant="secondary" size="md" className="mt-6">
            Back to Candidates
          </Button>
        </Card>
      </div>
    );
  }

  const candidateInterviews = interviews.filter((interview) => interview.candidateId === id);
  const candidateReports = getReportsForCandidate(id);
  const timeline = getCandidateTimeline(candidate, candidateInterviews);
  const notes = getCandidateNotes(id);

  return (
    <div className="flex flex-col gap-4">
      <Link
        href={siteConfig.candidatesHref}
        className="text-sm font-medium text-muted hover:text-foreground"
      >
        ← Back to Candidates
      </Link>
      <CandidateDetailClient
        candidate={candidate}
        job={job}
        candidateInterviews={candidateInterviews}
        candidateReports={candidateReports}
        initialNotes={notes}
        timeline={timeline}
      />
    </div>
  );
}
