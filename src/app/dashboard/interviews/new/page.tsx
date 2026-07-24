import type { Metadata } from "next";
import { PageHeader } from "@/components/dashboard/PageHeader";
import { ScheduleInterviewForm } from "@/components/interviews/ScheduleInterviewForm";
import { getCandidates } from "@/server/data/candidates";
import { getJobs } from "@/server/data/jobs";
import { getStaffOptions } from "@/server/data/staff";
import { PERMISSIONS } from "@/server/permission-map";
import { siteConfig } from "@/config/site";

export const metadata: Metadata = {
  title: `Schedule Interview | ${siteConfig.fullName}`,
  description: "Schedule an AI interview and generate a candidate access UID.",
};

type PageProps = {
  searchParams: Promise<{ candidate?: string }>;
};

export default async function ScheduleInterviewPage({ searchParams }: PageProps) {
  const { candidate } = await searchParams;
  const [candidates, jobs, interviewers] = await Promise.all([
    getCandidates(),
    getJobs(),
    getStaffOptions(PERMISSIONS.INTERVIEW_SCHEDULE),
  ]);

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Schedule Interview"
        description="Set up the interview details and generate a UID for the candidate."
      />
      <ScheduleInterviewForm
        initialCandidate={candidate}
        candidates={candidates}
        jobs={jobs}
        interviewers={interviewers}
      />
    </div>
  );
}
