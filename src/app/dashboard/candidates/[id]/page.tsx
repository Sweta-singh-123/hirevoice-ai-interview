import type { Metadata } from "next";
import Link from "next/link";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { CandidateDetailClient } from "@/components/candidates/CandidateDetailClient";
import { db } from "@/server/db";
import { requireOrgSession } from "@/server/permissions";
import { PERMISSIONS } from "@/server/permission-map";
import { getReportsForCandidate } from "@/lib/mock-reports";
import { getCandidateTimeline } from "@/lib/timelines";
import { formatDisplayDate } from "@/server/data/enum-maps";
import { siteConfig } from "@/config/site";

export const metadata: Metadata = {
  title: `Candidate | ${siteConfig.fullName}`,
  description: "Candidate profile, interview history, and scorecards.",
};

export const dynamic = "force-dynamic";

type PageProps = {
  params: Promise<{ id: string }>;
};

export default async function CandidateDetailPage({ params }: PageProps) {
  const { id } = await params;
  const { organizationId } = await requireOrgSession(PERMISSIONS.CANDIDATE_VIEW);

  // Query the real database, scoped to the caller's organization
  const candidateRow = await db.candidate.findFirst({
    where: { id, organizationId, deletedAt: null },
    include: {
      applications: {
        include: {
          job: {
            include: {
              recruiter: true,
              hiringManager: true,
            },
          },
          recruiter: true,
          interviews: { orderBy: { createdAt: "desc" } }
        },
        orderBy: { appliedAt: "desc" },
        take: 1,
      },
    },
  });

  if (!candidateRow) {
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

  const application = candidateRow.applications[0];
  const job = application?.job;

  if (!job) {
    return (
      <div className="flex flex-1 items-center justify-center py-16">
        <Card className="w-full max-w-md bg-white text-center">
          <h1 className="text-xl font-semibold text-foreground">Candidate data incomplete</h1>
          <p className="mt-2 text-sm text-muted">
            This candidate does not have an associated job application.
          </p>
          <Button href={siteConfig.candidatesHref} variant="secondary" size="md" className="mt-6">
            Back to Candidates
          </Button>
        </Card>
      </div>
    );
  }

  const candidateInterviews = application?.interviews ?? [];

  // Convert database candidate to mock candidate shape for compatibility
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const candidate: any = {
    id: candidateRow.id,
    name: candidateRow.fullName,
    email: candidateRow.email,
    phone: candidateRow.phone ?? "",
    location: candidateRow.location ?? "",
    appliedRole: job.title,
    jobId: job.id,
    experience: candidateRow.experienceSummary ?? "—",
    skills: candidateRow.skills,
    stage: application?.stage || "APPLIED",
    interviewStatus: candidateInterviews.length > 0 ? "In Progress" : "Not Scheduled",
    recruiter: application?.recruiter?.name ?? "Unassigned",
    source: candidateRow.source ?? "—",
    appliedDate: application ? formatDisplayDate(application.appliedAt) : formatDisplayDate(candidateRow.createdAt),
  };

  const candidateReports = getReportsForCandidate(id);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const timeline = getCandidateTimeline(candidate, candidateInterviews as any);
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
        job={{
          id: job.id,
          title: job.title,
          department: job.department,
          location: job.location,
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          employmentType: job.employmentType as any,
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          workArrangement: job.workArrangement as any,
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          experienceLevel: job.experienceLevel as any,
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          status: job.status as any,
          candidateCount: 0,
          openings: job.openings,
          hiringManager: job.hiringManager?.name ?? "Unassigned",
          recruiter: job.recruiter?.name ?? "Unassigned",
          createdDate: formatDisplayDate(job.createdAt),
        }}
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        candidateInterviews={candidateInterviews as any}
        candidateReports={candidateReports}
        initialNotes={notes}
        timeline={timeline}
      />
    </div>
  );
}

// eslint-disable-next-line @typescript-eslint/no-unused-vars
function getCandidateNotes(candidateId: string) {
  // TODO: load notes from database
  return [];
}
