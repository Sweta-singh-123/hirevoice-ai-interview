import type { Metadata } from "next";
import { PageHeader } from "@/components/dashboard/PageHeader";
import { AddCandidateForm } from "@/components/candidates/AddCandidateForm";
import { getJobs } from "@/server/data/jobs";
import { siteConfig } from "@/config/site";

export const metadata: Metadata = {
  title: `Add Candidate | ${siteConfig.fullName}`,
  description: "Add a new candidate to your hiring pipeline.",
};

export default async function AddCandidatePage() {
  const jobs = await getJobs();

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Add Candidate"
        description="Capture candidate details and attach their resume."
      />
      <AddCandidateForm jobs={jobs} />
    </div>
  );
}
