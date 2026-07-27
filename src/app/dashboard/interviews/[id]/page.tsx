import type { Metadata } from "next";
import Link from "next/link";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { InterviewDetailClient } from "@/components/interviews/InterviewDetailClient";
import { db } from "@/server/db";
import { requireOrgSession } from "@/server/permissions";
import { PERMISSIONS } from "@/server/permission-map";
import { getReportByInterviewId } from "@/lib/mock-reports";
import { getInterviewTimeline } from "@/lib/timelines";
import {
  INTERVIEW_STATUS_MAP,
  INTERVIEW_TYPE_MAP,
  INVITATION_STATUS_MAP,
  formatDisplayDate,
} from "@/server/data/enum-maps";
import { siteConfig } from "@/config/site";

export const metadata: Metadata = {
  title: `Interview | ${siteConfig.fullName}`,
  description: "Interview overview, schedule, and status.",
};

export const dynamic = "force-dynamic";

type PageProps = {
  params: Promise<{ id: string }>;
};

export default async function InterviewDetailPage({ params }: PageProps) {
  const { id } = await params;
  const { organizationId } = await requireOrgSession(PERMISSIONS.INTERVIEW_VIEW);

  // Query the real database, scoped to the caller's organization
  const interviewRow = await db.interview.findFirst({
    where: { id, organizationId, deletedAt: null },
    include: {
      uid: true,
      interviewer: true,
      application: {
        include: {
          candidate: true,
          job: {
            include: {
              recruiter: true,
              hiringManager: true,
            },
          },
        },
      },
      invitations: { orderBy: { createdAt: "desc" }, take: 1 },
    },
  });

  if (!interviewRow) {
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

  const candidate = interviewRow.application.candidate;
  const job = interviewRow.application.job;

  // Convert database interview to mock interview shape for compatibility
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const interview: any = {
    id: interviewRow.id,
    uid: interviewRow.uid?.uid ?? "—",
    candidate: candidate.fullName,
    candidateId: candidate.id,
    job: job.title,
    jobId: job.id,
    type: INTERVIEW_TYPE_MAP[interviewRow.type],
    date: interviewRow.scheduledAt ? formatDisplayDate(interviewRow.scheduledAt) : "—",
    time: interviewRow.scheduledAt
      ? interviewRow.scheduledAt.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" })
      : "—",
    status: INTERVIEW_STATUS_MAP[interviewRow.status],
    recruiter: interviewRow.interviewer?.name ?? "Unassigned",
    invitationStatus: interviewRow.invitations[0]
      ? INVITATION_STATUS_MAP[interviewRow.invitations[0].status]
      : "Not Sent",
    deviceCheckStatus: "Not performed",
  };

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
        candidate={{
          id: candidate.id,
          name: candidate.fullName,
          email: candidate.email,
          phone: candidate.phone ?? "",
          location: candidate.location ?? "",
          appliedRole: job.title,
          jobId: job.id,
          experience: candidate.experienceSummary ?? "—",
          skills: candidate.skills,
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          stage: "Interview" as any,
          interviewStatus: "In Progress",
          recruiter: interviewRow.interviewer?.name ?? "Unassigned",
          source: candidate.source ?? "—",
          appliedDate: formatDisplayDate(job.createdAt),
        }}
        job={{
          id: job.id,
          title: job.title,
          department: job.department,
          location: job.location,
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          employmentType: "Full-time" as any,
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          workArrangement: "Remote" as any,
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          experienceLevel: "Senior" as any,
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          status: "OPEN" as any,
          candidateCount: 0,
          openings: job.openings,
          hiringManager: "Unassigned",
          recruiter: "Unassigned",
          createdDate: formatDisplayDate(job.createdAt),
        }}
        report={report}
        timeline={timeline}
      />
    </div>
  );
}
